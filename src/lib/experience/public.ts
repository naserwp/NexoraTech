import "server-only";

import { experiences as localExperiences, getExperience as getLocalExperience } from "@/data/experience";
import { createPublicServerSupabaseClient } from "@/lib/supabase/public-server";

function mapEntry(row: Record<string, unknown>) {
  return {
    slug: String(row.slug), title: String(row.title), industry: String(row.industry), summary: String(row.summary),
    businessChallenge: String(row.business_challenge), responsibilities: (row.responsibilities as string[]) ?? [],
    planningAdministration: (row.planning_administration as string[]) ?? [], teamManagement: (row.team_management as string[]) ?? [],
    payrollAccounting: (row.payroll_accounting_coordination as string[]) ?? [], paymentOperations: (row.payment_merchant_operations as string[]) ?? [],
    technicalLeadership: (row.product_technical_leadership as string[]) ?? [], automationContribution: (row.automation_contribution as string[]) ?? [],
    skillsTools: (row.skills_tools as string[]) ?? [], contributionLabels: (row.contribution_labels as string[]) ?? [],
    seoTitle: row.seo_title ? String(row.seo_title) : null, seoDescription: row.seo_description ? String(row.seo_description) : null,
    canonicalUrl: row.canonical_url ? String(row.canonical_url) : null, openGraphTitle: row.open_graph_title ? String(row.open_graph_title) : null,
    openGraphDescription: row.open_graph_description ? String(row.open_graph_description) : null, twitterTitle: row.twitter_title ? String(row.twitter_title) : null,
    twitterDescription: row.twitter_description ? String(row.twitter_description) : null, publishedAt: row.published_at ? String(row.published_at) : null,
  };
}

export async function getPublicExperiences() {
  const supabase = createPublicServerSupabaseClient();
  if (!supabase) return localExperiences;
  const { data } = await supabase.from("experience_entries").select("*").eq("publication_status", "published").lte("published_at", new Date().toISOString()).order("position");
  if (!data?.length) return localExperiences;
  return data.map((row) => mapEntry(row));
}

export async function getPublicExperience(slug: string) {
  const supabase = createPublicServerSupabaseClient();
  if (!supabase) return getLocalExperience(slug);
  const { data } = await supabase.from("experience_entries").select("*").eq("slug", slug).eq("publication_status", "published").lte("published_at", new Date().toISOString()).maybeSingle();
  return data ? mapEntry(data) : getLocalExperience(slug);
}
