import "server-only";

import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function getApprovedAdminAuthorization() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "unavailable" as const };

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return { status: "unauthenticated" as const };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, display_name, role, status")
    .eq("id", authData.user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    profile.role !== "admin" ||
    profile.status !== "approved"
  ) {
    return { status: "forbidden" as const };
  }

  return {
    status: "approved" as const,
    supabase,
    user: authData.user,
    profile,
  };
}

export async function requireApprovedAdmin() {
  const authorization = await getApprovedAdminAuthorization();
  if (authorization.status !== "approved") notFound();
  return authorization;
}
