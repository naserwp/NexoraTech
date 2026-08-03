import "server-only";

import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function requireApprovedAdmin() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) notFound();

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) notFound();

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
    notFound();
  }

  return { user: authData.user, profile };
}
