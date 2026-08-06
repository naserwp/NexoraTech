import { NextResponse } from "next/server";
import { getApprovedAdminAuthorization } from "@/lib/auth/require-admin";
import { completeProjectMediaUpload } from "@/lib/project-media/server";

export async function POST(
  _request: Request,
  context: RouteContext<"/api/admin/project-media/sessions/[id]/complete">,
) {
  const authorization = await getApprovedAdminAuthorization();
  if (authorization.status !== "approved") {
    const status =
      authorization.status === "unauthenticated"
        ? 401
        : authorization.status === "forbidden"
          ? 403
          : 503;
    return NextResponse.json(
      {
        error: {
          code: authorization.status,
          message:
            status === 401
              ? "Sign in is required."
              : status === 403
                ? "Administrator access is required."
                : "The upload service is unavailable.",
        },
      },
      { status },
    );
  }

  const { id } = await context.params;
  const result = await completeProjectMediaUpload({
    sessionId: id,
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
  return NextResponse.json(result.value);
}
