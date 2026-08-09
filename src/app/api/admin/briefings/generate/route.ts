import { NextResponse } from "next/server";
import type { GenerateBriefingResult, ValidatedBriefingGenerationRequest } from "@/lib/briefing-generation/types";
import {
  readBoundedJsonBody,
  validateBriefingGenerationRequest,
} from "@/lib/briefing-generation/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

type RouteAuthorization =
  | { status: "approved"; supabase: unknown }
  | { status: "unauthenticated" | "forbidden" | "unavailable" };

type RouteDependencies = {
  authorize: () => Promise<RouteAuthorization>;
  execute: (
    request: ValidatedBriefingGenerationRequest,
    supabase: unknown,
  ) => Promise<GenerateBriefingResult>;
};

export async function handleGenerateBriefingRequest(
  request: Request,
  dependencies: RouteDependencies,
) {
  const authorization = await dependencies.authorize();
  if (authorization.status !== "approved") {
    if (authorization.status === "unauthenticated") {
      return json({ error: { code: "unauthenticated" } }, 401);
    }
    if (authorization.status === "forbidden") {
      return json({ error: { code: "forbidden" } }, 403);
    }
    return json({ error: { code: "generation_unavailable" } }, 503);
  }

  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    return json({ error: { code: "unsupported_content_type" } }, 415);
  }
  const body = await readBoundedJsonBody(request);
  if (!body.ok) {
    return json({ error: { code: body.code } }, body.code === "request_too_large" ? 413 : 400);
  }
  const validated = validateBriefingGenerationRequest(body.value, body.bytes);
  if (!validated.ok) {
    return json({ error: { code: validated.code } }, validated.code === "request_too_large" ? 413 : 400);
  }

  const result = await dependencies.execute(validated.value, authorization.supabase);
  if (!result.ok) return json({ error: { code: result.code } }, result.status);
  const status =
    result.value.status === "completed"
      ? 201
      : result.value.status === "failed"
        ? 409
        : 202;
  return json(result.value, status);
}

export async function POST(request: Request) {
  return handleGenerateBriefingRequest(request, {
    async authorize() {
      const { getApprovedAdminAuthorization } = await import("@/lib/auth/require-admin");
      return getApprovedAdminAuthorization();
    },
    async execute(validated, supabase) {
      const {
        createBriefingGenerationDatabase,
        generateBriefingDraftForAdmin,
      } = await import("@/lib/briefing-generation/server");
      const database = createBriefingGenerationDatabase(
        supabase as import("@/lib/briefing-generation/server").SupabaseRpcClient,
      );
      return generateBriefingDraftForAdmin(validated, { database });
    },
  });
}
