import "server-only";

import { NextResponse } from "next/server";
import { hasValidCronAuthorization } from "@/lib/project-media/cleanup/auth";
import { runProjectMediaCleanup } from "@/lib/project-media/cleanup/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const noStoreHeaders = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return NextResponse.json(
      { error: "unauthorized" },
      { status: 401, headers: noStoreHeaders },
    );
  }
  if (
    !hasValidCronAuthorization(
      request.headers.get("authorization"),
      cronSecret,
    )
  ) {
    return NextResponse.json(
      { error: "unauthorized" },
      { status: 401, headers: noStoreHeaders },
    );
  }

  try {
    const result = await runProjectMediaCleanup();
    if (!result) {
      return NextResponse.json(
        { error: "service_unavailable" },
        { status: 503, headers: noStoreHeaders },
      );
    }
    return NextResponse.json(result, {
      status: 200,
      headers: noStoreHeaders,
    });
  } catch {
    return NextResponse.json(
      { error: "internal_error" },
      { status: 500, headers: noStoreHeaders },
    );
  }
}
