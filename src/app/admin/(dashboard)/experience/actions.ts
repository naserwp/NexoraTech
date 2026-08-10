"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminExperience, isExperienceId, validateExperience, type ExperienceActionState } from "@/lib/admin/experience";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function failure(): ExperienceActionState { return { status: "error", message: "The experience entry could not be saved safely.", fieldErrors: {} }; }
function refresh(slug: string) { revalidatePath("/admin"); revalidatePath("/admin/experience"); revalidatePath("/experience"); revalidatePath(`/experience/${slug}`); }

async function audit(actorId: string, action: string, id: string, data: object) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return;
  await supabase.from("audit_logs").insert({ actor_id: actorId, action, table_name: "experience_entries", record_id: id, new_data: data });
}

export async function createExperienceAction(_state: ExperienceActionState, formData: FormData): Promise<ExperienceActionState> {
  const { user, supabase } = await requireApprovedAdmin();
  const validation = validateExperience(formData);
  if (!validation.ok) return validation.state;
  const { data, error } = await supabase.from("experience_entries").insert({ ...validation.payload, publication_status: "draft", published_at: null, scheduled_at: null, created_by: user.id, updated_by: user.id }).select("id, slug, title").single();
  if (error || !data) return failure();
  await audit(user.id, "experience.create", data.id, data);
  refresh(data.slug);
  redirect(`/admin/experience/${data.id}?created=1`);
}

export async function updateExperienceAction(id: string, _state: ExperienceActionState, formData: FormData): Promise<ExperienceActionState> {
  if (!isExperienceId(id)) return failure();
  const { user, supabase } = await requireApprovedAdmin();
  const existing = await getAdminExperience(id);
  if (!existing || existing.publication_status === "published") return failure();
  const validation = validateExperience(formData);
  if (!validation.ok) return validation.state;
  const { data, error } = await supabase.from("experience_entries").update({ ...validation.payload, updated_by: user.id }).eq("id", id).select("id, slug, title").single();
  if (error || !data) return failure();
  await audit(user.id, "experience.update", id, data);
  refresh(data.slug); refresh(existing.slug);
  redirect(`/admin/experience/${id}/edit?updated=1`);
}

export async function changeExperiencePublicationAction(formData: FormData) {
  const id = formData.get("experienceId");
  const status = formData.get("publicationStatus");
  if (!isExperienceId(id) || !["draft", "published"].includes(String(status))) redirect("/admin/experience?changed=invalid");
  const { user, supabase } = await requireApprovedAdmin();
  const existing = await getAdminExperience(id);
  if (!existing) redirect("/admin/experience?changed=missing");
  const { data, error } = await supabase.from("experience_entries").update({ publication_status: status, published_at: status === "published" ? new Date().toISOString() : null, scheduled_at: null, updated_by: user.id }).eq("id", id).select("id, slug, publication_status").single();
  if (error || !data) redirect(`/admin/experience/${id}?changed=error`);
  await audit(user.id, status === "published" ? "experience.publish" : "experience.unpublish", id, data);
  refresh(data.slug);
  redirect(`/admin/experience/${id}?changed=${status}`);
}
