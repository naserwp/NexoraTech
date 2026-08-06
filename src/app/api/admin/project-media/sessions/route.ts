import { NextResponse } from "next/server";
import { getApprovedAdminAuthorization } from "@/lib/auth/require-admin";
import { createProjectMediaUploadSession } from "@/lib/project-media/server";

function authorizationError(status: string) {
  if (status === "unauthenticated") {
    return NextResponse.json(
      { error: { code: "unauthenticated", message: "Sign in is required." } },
      { status: 401 },
    );
  }
  if (status === "forbidden") {
    return NextResponse.json(
      { error: { code: "forbidden", message: "Administrator access is required." } },
      { status: 403 },
    );
  }
  return NextResponse.json(
    { error: { code: "unavailable", message: "The upload service is unavailable." } },
    { status: 503 },
  );
}

export async function POST(request: Request) {
  const authorization = await getApprovedAdminAuthorization();
  if (authorization.status !== "approved") {
    return authorizationError(authorization.status);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "invalid_json", message: "Enter a valid upload request." } },
      { status: 400 },
    );
  }

  const result = await createProjectMediaUploadSession({
    body,
    userId: authorization.user.id,
    supabase: authorization.supabase,
  });
  if (!result.ok) {
    return NextResponse.json(
      {
        error: {
          code: result.code,
          message: result.message,
          retryable: Boolean(result.retryable),
        },
      },
      { status: result.status },
    );
  }
  return NextResponse.json(result.value, { status: 201 });
}
