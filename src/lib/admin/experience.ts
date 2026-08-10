import "server-only";

import { createServerSupabaseClient } from "@/lib/supabase/server";

export type ExperienceActionState = { status: "idle" | "error"; message: string; fieldErrors: Record<string, string> };
export const emptyExperienceState: ExperienceActionState = { status: "idle", message: "", fieldErrors: {} };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isExperienceId(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function list(value: string) {
  return value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
}

export function validateExperience(formData: FormData) {
  const values = {
    title: text(formData, "title"), slug: text(formData, "slug").toLowerCase(),
    industry: text(formData, "industry"), summary: text(formData, "summary"),
    businessChallenge: text(formData, "businessChallenge"), confidentialityNotice: text(formData, "confidentialityNotice"),
    responsibilities: text(formData, "responsibilities"), skillsTools: text(formData, "skillsTools"),
    contributionLabels: text(formData, "contributionLabels"), position: text(formData, "position"),
    seoTitle: text(formData, "seoTitle"), seoDescription: text(formData, "seoDescription"),
    canonicalUrl: text(formData, "canonicalUrl"), openGraphTitle: text(formData, "openGraphTitle"), openGraphDescription: text(formData, "openGraphDescription"), twitterTitle: text(formData, "twitterTitle"), twitterDescription: text(formData, "twitterDescription"),
  };
  const fieldErrors: Record<string, string> = {};
  if (values.title.length < 1 || values.title.length > 160) fieldErrors.title = "Use 1 to 160 characters.";
  if (!slugPattern.test(values.slug) || values.slug.length > 180) fieldErrors.slug = "Use lowercase letters, numbers and single hyphens.";
  if (values.industry.length < 1 || values.industry.length > 160) fieldErrors.industry = "Use 1 to 160 anonymized characters.";
  if (values.summary.length < 1 || values.summary.length > 500) fieldErrors.summary = "Use 1 to 500 characters.";
  if (values.businessChallenge.length < 1 || values.businessChallenge.length > 10000) fieldErrors.businessChallenge = "Use 1 to 10,000 characters.";
  if (values.confidentialityNotice.length < 1 || values.confidentialityNotice.length > 2000) fieldErrors.confidentialityNotice = "A confidentiality notice is required.";
  const position = Number(values.position || "0");
  if (!Number.isInteger(position) || position < 0) fieldErrors.position = "Use zero or a positive whole number.";
  if (values.seoTitle.length > 70) fieldErrors.seoTitle = "Use no more than 70 characters.";
  if (values.seoDescription.length > 170) fieldErrors.seoDescription = "Use no more than 170 characters.";
  if (values.canonicalUrl && (!values.canonicalUrl.startsWith("https://") || values.canonicalUrl.length > 2048)) fieldErrors.canonicalUrl = "Use a valid HTTPS URL.";
  if (values.openGraphTitle.length > 95) fieldErrors.openGraphTitle = "Use no more than 95 characters.";
  if (values.openGraphDescription.length > 300) fieldErrors.openGraphDescription = "Use no more than 300 characters.";
  if (values.twitterTitle.length > 70) fieldErrors.twitterTitle = "Use no more than 70 characters.";
  if (values.twitterDescription.length > 200) fieldErrors.twitterDescription = "Use no more than 200 characters.";
  for (const key of ["responsibilities", "skillsTools", "contributionLabels"] as const) {
    const items = list(values[key]);
    if (items.length > 40 || items.some((item) => item.length > 500)) fieldErrors[key] = "Use at most 40 lines of 500 characters each.";
  }
  if (Object.keys(fieldErrors).length) return { ok: false as const, values, state: { status: "error" as const, message: "Review the highlighted fields.", fieldErrors } };
  return { ok: true as const, values, payload: {
    title: values.title, slug: values.slug, industry: values.industry, summary: values.summary,
    business_challenge: values.businessChallenge, responsibilities: list(values.responsibilities),
    skills_tools: list(values.skillsTools), contribution_labels: list(values.contributionLabels),
    confidentiality_notice: values.confidentialityNotice, position,
    seo_title: values.seoTitle || null, seo_description: values.seoDescription || null,
    canonical_url: values.canonicalUrl || null, open_graph_title: values.openGraphTitle || null, open_graph_description: values.openGraphDescription || null,
    twitter_title: values.twitterTitle || null, twitter_description: values.twitterDescription || null,
  } };
}

export async function getAdminExperiences() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { rows: [], unavailable: true };
  const { data, error } = await supabase.from("experience_entries")
    .select("id, title, slug, industry, publication_status, position, updated_at")
    .order("position", { ascending: true }).order("updated_at", { ascending: false });
  return { rows: data ?? [], unavailable: Boolean(error) };
}

export async function getAdminExperience(id: string) {
  if (!isExperienceId(id)) return null;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;
  const { data } = await supabase.from("experience_entries").select("*").eq("id", id).maybeSingle();
  return data ?? null;
}
