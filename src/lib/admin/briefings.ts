import "server-only";

import { createServerSupabaseClient } from "@/lib/supabase/server";

export const briefingPublicationValues = [
  "draft",
  "review",
  "scheduled",
  "published",
  "archived",
] as const;
export const briefingVerificationValues = [
  "unverified",
  "pending",
  "verified",
  "rejected",
] as const;

export type BriefingPublication = (typeof briefingPublicationValues)[number];
export type BriefingVerification = (typeof briefingVerificationValues)[number];

export type BriefingFilters = {
  search: string;
  publication: BriefingPublication | "";
  verification: BriefingVerification | "";
  page: number;
};

export type BriefingActionState = {
  status: "idle" | "error";
  message: string;
  fieldErrors: Record<string, string>;
};

export type BriefingFormValues = {
  briefingDate: string;
  title: string;
  slug: string;
  executiveSummary: string;
  categories: string;
  actionableIdeas: string;
  editorialNotes: string;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  openGraphTitle: string;
  openGraphDescription: string;
  twitterTitle: string;
  twitterDescription: string;
  structuredDataType: "Article" | "NewsArticle";
  readingTimeMinutes: string;
  featuredMediaId: string;
  imageAltText: string;
  imageAttribution: string;
  verificationStatus: BriefingVerification;
};

const PAGE_SIZE = 12;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function safeText(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function stringList(value: string) {
  return value
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function isBriefingIdentifier(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

export function normalizeBriefingFilters(input: Record<string, string | undefined>): BriefingFilters {
  const publication = briefingPublicationValues.includes(input.publication as BriefingPublication)
    ? (input.publication as BriefingPublication)
    : "";
  const verification = briefingVerificationValues.includes(input.verification as BriefingVerification)
    ? (input.verification as BriefingVerification)
    : "";
  const parsedPage = Number(input.page);
  return {
    search: (input.search ?? "").trim().slice(0, 160),
    publication,
    verification,
    page: Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1,
  };
}

export function validateBriefingForm(formData: FormData):
  | { ok: true; payload: Record<string, unknown>; values: BriefingFormValues }
  | { ok: false; state: BriefingActionState; values: BriefingFormValues } {
  const verification = safeText(formData.get("verificationStatus"));
  const values: BriefingFormValues = {
    briefingDate: safeText(formData.get("briefingDate")),
    title: safeText(formData.get("title")),
    slug: safeText(formData.get("slug")).toLowerCase(),
    executiveSummary: safeText(formData.get("executiveSummary")),
    categories: safeText(formData.get("categories")),
    actionableIdeas: safeText(formData.get("actionableIdeas")),
    editorialNotes: safeText(formData.get("editorialNotes")),
    seoTitle: safeText(formData.get("seoTitle")),
    seoDescription: safeText(formData.get("seoDescription")),
    canonicalUrl: safeText(formData.get("canonicalUrl")),
    openGraphTitle: safeText(formData.get("openGraphTitle")),
    openGraphDescription: safeText(formData.get("openGraphDescription")),
    twitterTitle: safeText(formData.get("twitterTitle")),
    twitterDescription: safeText(formData.get("twitterDescription")),
    structuredDataType: safeText(formData.get("structuredDataType")) === "Article" ? "Article" : "NewsArticle",
    readingTimeMinutes: safeText(formData.get("readingTimeMinutes")),
    featuredMediaId: safeText(formData.get("featuredMediaId")),
    imageAltText: safeText(formData.get("imageAltText")),
    imageAttribution: safeText(formData.get("imageAttribution")),
    verificationStatus: briefingVerificationValues.includes(verification as BriefingVerification)
      ? (verification as BriefingVerification)
      : "unverified",
  };
  const fieldErrors: Record<string, string> = {};
  if (!validDate(values.briefingDate)) fieldErrors.briefingDate = "Enter a valid briefing date.";
  if (values.title.length < 1 || values.title.length > 180) fieldErrors.title = "Use 1 to 180 characters.";
  if (!slugPattern.test(values.slug) || values.slug.length > 180) fieldErrors.slug = "Use lowercase letters, numbers, and single hyphens.";
  if (values.executiveSummary.length < 1 || values.executiveSummary.length > 10_000) fieldErrors.executiveSummary = "Use 1 to 10,000 characters.";
  if (values.editorialNotes.length > 10_000) fieldErrors.editorialNotes = "Use no more than 10,000 characters.";
  if (values.seoTitle.length > 70) fieldErrors.seoTitle = "Use no more than 70 characters.";
  if (values.seoDescription.length > 170) fieldErrors.seoDescription = "Use no more than 170 characters.";
  if (values.canonicalUrl && (!values.canonicalUrl.startsWith("https://") || values.canonicalUrl.length > 2048)) fieldErrors.canonicalUrl = "Use a valid HTTPS URL.";
  if (values.openGraphTitle.length > 95) fieldErrors.openGraphTitle = "Use no more than 95 characters.";
  if (values.openGraphDescription.length > 300) fieldErrors.openGraphDescription = "Use no more than 300 characters.";
  if (values.twitterTitle.length > 70) fieldErrors.twitterTitle = "Use no more than 70 characters.";
  if (values.twitterDescription.length > 200) fieldErrors.twitterDescription = "Use no more than 200 characters.";
  const readingTime = values.readingTimeMinutes ? Number(values.readingTimeMinutes) : null;
  if (readingTime !== null && (!Number.isInteger(readingTime) || readingTime < 1 || readingTime > 120)) fieldErrors.readingTimeMinutes = "Use 1 to 120 minutes.";
  if (values.featuredMediaId && !isBriefingIdentifier(values.featuredMediaId)) fieldErrors.featuredMediaId = "Select a valid media asset.";
  if (values.imageAltText.length > 500 || (values.featuredMediaId && !values.imageAltText)) fieldErrors.imageAltText = "Alt text is required for selected media and limited to 500 characters.";
  if (values.imageAttribution.length > 500) fieldErrors.imageAttribution = "Use no more than 500 characters.";
  const categories = stringList(values.categories);
  const ideas = stringList(values.actionableIdeas);
  if (categories.some((item) => item.length > 120) || categories.length > 20) fieldErrors.categories = "Use at most 20 categories of 120 characters each.";
  if (ideas.some((item) => item.length > 1_000) || ideas.length > 20) fieldErrors.actionableIdeas = "Use at most 20 ideas of 1,000 characters each.";
  if (Object.keys(fieldErrors).length) {
    return { ok: false, values, state: { status: "error", message: "Review the highlighted fields.", fieldErrors } };
  }
  return {
    ok: true,
    values,
    payload: {
      briefing_date: values.briefingDate,
      title: values.title,
      slug: values.slug,
      executive_summary: values.executiveSummary,
      categories,
      actionable_ideas: ideas,
      editorial_notes: values.editorialNotes || null,
      seo_title: values.seoTitle || null,
      seo_description: values.seoDescription || null,
      canonical_url: values.canonicalUrl || null,
      open_graph_title: values.openGraphTitle || null,
      open_graph_description: values.openGraphDescription || null,
      twitter_title: values.twitterTitle || null,
      twitter_description: values.twitterDescription || null,
      structured_data_type: values.structuredDataType,
      reading_time_minutes: readingTime,
      featured_media_id: values.featuredMediaId || null,
      image_alt_text: values.imageAltText || null,
      image_attribution: values.imageAttribution || null,
      verification_status: values.verificationStatus,
    },
  };
}

export async function getAdminBriefings(filters: BriefingFilters) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { briefings: [], count: 0, pages: 1, unavailable: true };
  const from = (filters.page - 1) * PAGE_SIZE;
  let query = supabase
    .from("briefings")
    .select("id, briefing_date, title, slug, verification_status, publication_status, is_demo, updated_at, published_at", { count: "exact" })
    .order("briefing_date", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  if (filters.search) {
    const escaped = filters.search.replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim();
    if (!escaped) return { briefings: [], count: 0, pages: 1, unavailable: false };
    query = query.or(`title.ilike.%${escaped}%,slug.ilike.%${escaped}%`);
  }
  if (filters.publication) query = query.eq("publication_status", filters.publication);
  if (filters.verification) query = query.eq("verification_status", filters.verification);
  const { data, error, count } = await query;
  return {
    briefings: data ?? [],
    count: count ?? 0,
    pages: Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE)),
    unavailable: Boolean(error),
  };
}

export async function getAdminBriefing(id: string) {
  if (!isBriefingIdentifier(id)) return null;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;
  const { data: briefing, error } = await supabase
    .from("briefings")
    .select("id, briefing_date, title, slug, executive_summary, categories, actionable_ideas, editorial_notes, verification_status, publication_status, is_demo, scheduled_at, published_at, seo_title, seo_description, canonical_url, open_graph_title, open_graph_description, twitter_title, twitter_description, structured_data_type, reading_time_minutes, featured_media_id, image_alt_text, image_attribution, created_at, updated_at")
    .eq("id", id)
    .maybeSingle();
  if (error || !briefing) return null;
  const { data: items, error: itemsError } = await supabase
    .from("briefing_items")
    .select("id, category, headline, summary, why_it_matters, actionable_takeaway, reviewer_notes, verification_status, verified_at, position")
    .eq("briefing_id", id)
    .order("position", { ascending: true });
  if (itemsError) return { briefing, items: [], sources: [], relatedUnavailable: true };
  const itemIds = (items ?? []).map((item) => item.id);
  if (!itemIds.length) return { briefing, items: [], sources: [], relatedUnavailable: false };
  const { data: sources, error: sourcesError } = await supabase
    .from("briefing_sources")
    .select("id, briefing_item_id, source_name, canonical_source_url, publication_date, event_date, reviewer_notes, position, verification_status, verified_at")
    .in("briefing_item_id", itemIds)
    .order("position", { ascending: true });
  return { briefing, items: items ?? [], sources: sources ?? [], relatedUnavailable: Boolean(sourcesError) };
}

export async function getPublishedMediaOptions() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];
  const { data } = await supabase.from("media_assets")
    .select("id, alt_text, storage_path")
    .eq("visibility", "public")
    .eq("publication_status", "published")
    .order("created_at", { ascending: false })
    .limit(100);
  return data ?? [];
}

export async function getBriefingOverview() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { drafts: null, published: null, pending: null, recent: [], unavailable: true };
  const [drafts, published, pending, recent] = await Promise.all([
    supabase.from("briefings").select("id", { head: true, count: "exact" }).eq("publication_status", "draft"),
    supabase.from("briefings").select("id", { head: true, count: "exact" }).eq("publication_status", "published"),
    supabase.from("briefings").select("id", { head: true, count: "exact" }).eq("verification_status", "pending"),
    supabase.from("briefings").select("id, title, publication_status, verification_status, updated_at").order("updated_at", { ascending: false }).limit(5),
  ]);
  return {
    drafts: drafts.error ? null : drafts.count ?? 0,
    published: published.error ? null : published.count ?? 0,
    pending: pending.error ? null : pending.count ?? 0,
    recent: recent.data ?? [],
    unavailable: Boolean(drafts.error || published.error || pending.error || recent.error),
  };
}
