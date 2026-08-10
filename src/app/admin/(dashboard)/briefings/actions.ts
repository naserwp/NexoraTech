"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { BriefingActionState, BriefingPublication } from "@/lib/admin/briefings";
import { briefingVerificationValues, getAdminBriefing, isBriefingIdentifier, validateBriefingForm } from "@/lib/admin/briefings";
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

function value(formData: FormData, name: string) {
  const raw = formData.get(name);
  return typeof raw === "string" ? raw.trim() : "";
}

function safeHttpsUrl(input: string) {
  try { const url = new URL(input); return url.protocol === "https:" && input.length <= 2048; } catch { return false; }
}

async function editableBriefing(id: string) {
  const record = await getAdminBriefing(id);
  return record && record.briefing.publication_status !== "published" ? record : null;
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
      !sourcedItems ||
      !previous.briefing.seo_title ||
      !previous.briefing.seo_description ||
      (previous.briefing.featured_media_id && !previous.briefing.image_alt_text)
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

export async function addBriefingItemAction(formData: FormData) {
  const briefingId = value(formData, "briefingId");
  const category = value(formData, "category");
  const headline = value(formData, "headline");
  const summary = value(formData, "summary");
  const whyItMatters = value(formData, "whyItMatters");
  const actionableTakeaway = value(formData, "actionableTakeaway");
  const reviewerNotes = value(formData, "reviewerNotes");
  const position = Number(value(formData, "position") || "0");
  if (!isBriefingIdentifier(briefingId) || category.length < 1 || category.length > 120 || headline.length < 1 || headline.length > 240 || summary.length < 1 || summary.length > 10_000 || whyItMatters.length < 1 || whyItMatters.length > 10_000 || actionableTakeaway.length > 5_000 || reviewerNotes.length > 5_000 || !Number.isInteger(position) || position < 0) redirect(`/admin/briefings/${briefingId}?content=invalid`);
  const { user, supabase } = await requireApprovedAdmin();
  const parent = await editableBriefing(briefingId);
  if (!parent) redirect(`/admin/briefings/${briefingId}?content=blocked`);
  const { data, error } = await supabase.from("briefing_items").insert({ briefing_id: briefingId, category, headline, summary, why_it_matters: whyItMatters, actionable_takeaway: actionableTakeaway || null, reviewer_notes: reviewerNotes || null, position, verification_status: "unverified" }).select("id, headline").single();
  if (error || !data) redirect(`/admin/briefings/${briefingId}?content=error`);
  await audit(user.id, "briefing.item.create", data.id, null, data);
  revalidateBriefing(parent.briefing.slug);
  redirect(`/admin/briefings/${briefingId}?content=item-added`);
}

export async function addBriefingSourceAction(formData: FormData) {
  const briefingId = value(formData, "briefingId");
  const itemId = value(formData, "itemId");
  const sourceName = value(formData, "sourceName");
  const sourceUrl = value(formData, "sourceUrl");
  const publicationDate = value(formData, "publicationDate");
  const eventDate = value(formData, "eventDate");
  const reviewerNotes = value(formData, "reviewerNotes");
  const position = Number(value(formData, "position") || "0");
  if (!isBriefingIdentifier(briefingId) || !isBriefingIdentifier(itemId) || sourceName.length < 1 || sourceName.length > 200 || !safeHttpsUrl(sourceUrl) || !/^\d{4}-\d{2}-\d{2}$/.test(publicationDate) || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate) || reviewerNotes.length > 5_000 || !Number.isInteger(position) || position < 0) redirect(`/admin/briefings/${briefingId}?content=invalid`);
  const { user, supabase } = await requireApprovedAdmin();
  const parent = await editableBriefing(briefingId);
  if (!parent || !parent.items.some((item) => item.id === itemId)) redirect(`/admin/briefings/${briefingId}?content=blocked`);
  const { data, error } = await supabase.from("briefing_sources").insert({ briefing_item_id: itemId, source_name: sourceName, canonical_source_url: sourceUrl, publication_date: publicationDate, event_date: eventDate, reviewer_notes: reviewerNotes || null, position, verification_status: "unverified" }).select("id, source_name").single();
  if (error || !data) redirect(`/admin/briefings/${briefingId}?content=error`);
  await audit(user.id, "briefing.source.create", data.id, null, data);
  revalidateBriefing(parent.briefing.slug);
  redirect(`/admin/briefings/${briefingId}?content=source-added`);
}

export async function changeBriefingVerificationAction(formData: FormData) {
  const briefingId = value(formData, "briefingId");
  const recordId = value(formData, "recordId");
  const kind = value(formData, "kind");
  const requested = value(formData, "verificationStatus");
  if (!isBriefingIdentifier(briefingId) || !isBriefingIdentifier(recordId) || !["item", "source"].includes(kind) || !briefingVerificationValues.includes(requested as never)) redirect(`/admin/briefings/${briefingId}?content=invalid`);
  const { user, supabase } = await requireApprovedAdmin();
  const parent = await editableBriefing(briefingId);
  if (!parent) redirect(`/admin/briefings/${briefingId}?content=blocked`);
  const table = kind === "item" ? "briefing_items" : "briefing_sources";
  const belongs = kind === "item" ? parent.items.some((item) => item.id === recordId) : parent.sources.some((source) => source.id === recordId);
  if (!belongs) redirect(`/admin/briefings/${briefingId}?content=blocked`);
  const verified = requested === "verified";
  const { error } = await supabase.from(table).update({ verification_status: requested, verified_by: verified ? user.id : null, verified_at: verified ? new Date().toISOString() : null }).eq("id", recordId);
  if (error) redirect(`/admin/briefings/${briefingId}?content=error`);
  await audit(user.id, `briefing.${kind}.verify`, recordId, null, { verification_status: requested });
  revalidateBriefing(parent.briefing.slug);
  redirect(`/admin/briefings/${briefingId}?content=verification-updated`);
}

export async function removeBriefingChildAction(formData: FormData) {
  const briefingId = value(formData, "briefingId");
  const recordId = value(formData, "recordId");
  const kind = value(formData, "kind");
  if (!isBriefingIdentifier(briefingId) || !isBriefingIdentifier(recordId) || !["item", "source"].includes(kind)) redirect(`/admin/briefings/${briefingId}?content=invalid`);
  const { user, supabase } = await requireApprovedAdmin();
  const parent = await editableBriefing(briefingId);
  if (!parent) redirect(`/admin/briefings/${briefingId}?content=blocked`);
  const belongs = kind === "item" ? parent.items.some((item) => item.id === recordId) : parent.sources.some((source) => source.id === recordId);
  if (!belongs) redirect(`/admin/briefings/${briefingId}?content=blocked`);
  const { error } = await supabase.from(kind === "item" ? "briefing_items" : "briefing_sources").delete().eq("id", recordId);
  if (error) redirect(`/admin/briefings/${briefingId}?content=error`);
  await audit(user.id, `briefing.${kind}.remove`, recordId, null, { removed: true });
  revalidateBriefing(parent.briefing.slug);
  redirect(`/admin/briefings/${briefingId}?content=${kind}-removed`);
}
