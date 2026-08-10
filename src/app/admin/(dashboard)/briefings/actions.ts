"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { BriefingActionState, BriefingPublication } from "@/lib/admin/briefings";
import { getAdminBriefing, isBriefingIdentifier, validateBriefingForm } from "@/lib/admin/briefings";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function safeError(code?: string): BriefingActionState {
  return {
    status: "error",
    message: code === "23505" ? "A briefing already uses that date or slug." : "The briefing could not be saved safely.",
    fieldErrors: code === "23505" ? { slug: "Choose a unique slug and date." } : {},
  };
}

async function audit(actorId: string, action: string, recordId: string, oldData: object | null, newData: object | null) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return false;
  const { error } = await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action,
    table_name: "briefings",
    record_id: recordId,
    old_data: oldData,
    new_data: newData,
  });
  return !error;
}

function revalidateBriefing(slug: string, oldSlug?: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/briefings");
  revalidatePath("/briefing");
  revalidatePath("/briefing/archive");
  revalidatePath(`/briefing/${slug}`);
  if (oldSlug && oldSlug !== slug) revalidatePath(`/briefing/${oldSlug}`);
}

export async function createBriefingAction(_state: BriefingActionState, formData: FormData): Promise<BriefingActionState> {
  const { user } = await requireApprovedAdmin();
  const validation = validateBriefingForm(formData);
  if (!validation.ok) return validation.state;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return safeError();
  const { data, error } = await supabase.from("briefings").insert({
    ...validation.payload,
    publication_status: "draft",
    published_at: null,
    scheduled_at: null,
    is_demo: false,
    created_by: user.id,
    updated_by: user.id,
  }).select("id, title, slug, publication_status, verification_status").single();
  if (error || !data) return safeError(error?.code);
  const audited = await audit(user.id, "briefing.create", data.id, null, data);
  revalidateBriefing(data.slug);
  redirect(`/admin/briefings/${data.id}?created=1${audited ? "" : "&audit=warning"}`);
}

export async function updateBriefingAction(id: string, _state: BriefingActionState, formData: FormData): Promise<BriefingActionState> {
  if (!isBriefingIdentifier(id)) return safeError();
  const { user } = await requireApprovedAdmin();
  const validation = validateBriefingForm(formData);
  if (!validation.ok) return validation.state;
  const previous = await getAdminBriefing(id);
  if (!previous || previous.briefing.publication_status === "published") {
    return { status: "error", message: "Published briefings must be unpublished before editing.", fieldErrors: {} };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) return safeError();
  const { data, error } = await supabase.from("briefings").update({
    ...validation.payload,
    updated_by: user.id,
  }).eq("id", id).select("id, title, slug, publication_status, verification_status").single();
  if (error || !data) return safeError(error?.code);
  const audited = await audit(user.id, "briefing.update", id,
    { title: previous.briefing.title, slug: previous.briefing.slug, verification_status: previous.briefing.verification_status }, data);
  revalidateBriefing(data.slug, previous.briefing.slug);
  redirect(`/admin/briefings/${id}/edit?updated=1${audited ? "" : "&audit=warning"}`);
}

export async function changeBriefingPublicationAction(formData: FormData) {
  const id = formData.get("briefingId");
  const requested = formData.get("publicationStatus");
  if (!isBriefingIdentifier(id) || !["draft", "published"].includes(String(requested))) {
    redirect("/admin/briefings?changed=invalid");
  }
  const status = requested as BriefingPublication;
  const { user } = await requireApprovedAdmin();
  const previous = await getAdminBriefing(id);
  if (!previous) redirect("/admin/briefings?changed=missing");
  if (status === "published") {
    const verifiedItems =
      previous.items.length > 0 &&
      previous.items.every((item) => item.verification_status === "verified");
    const verifiedSources =
      previous.sources.length > 0 &&
      previous.sources.every((source) => source.verification_status === "verified");
    const sourcedItems = previous.items.every((item) =>
      previous.sources.some((source) => source.briefing_item_id === item.id),
    );
    if (
      previous.relatedUnavailable ||
      previous.briefing.verification_status !== "verified" ||
      !verifiedItems ||
      !verifiedSources ||
      !sourcedItems
    ) {
      redirect(`/admin/briefings/${id}?changed=guarded`);
    }
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/admin/briefings?changed=error");
  const { data, error } = await supabase.from("briefings").update({
    publication_status: status,
    published_at: status === "published" ? new Date().toISOString() : null,
    scheduled_at: null,
    updated_by: user.id,
  }).eq("id", id).select("id, title, slug, publication_status, verification_status").single();
  if (error || !data) redirect(`/admin/briefings/${id}?changed=guarded`);
  const audited = await audit(user.id, status === "published" ? "briefing.publish" : "briefing.unpublish", id,
    { publication_status: previous.briefing.publication_status }, { publication_status: data.publication_status });
  revalidateBriefing(data.slug);
  redirect(`/admin/briefings/${id}?changed=${status}${audited ? "" : "&audit=warning"}`);
}
