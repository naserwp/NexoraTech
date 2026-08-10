import "server-only";

import { briefings as localBriefings, getBriefing as getLocalBriefing } from "@/data/briefings";
import { createPublicServerSupabaseClient } from "@/lib/supabase/public-server";

export async function getPublishedBriefings() {
  const supabase = createPublicServerSupabaseClient();
  if (!supabase) return localBriefings;
  const { data } = await supabase.from("briefings")
    .select("slug, title, briefing_date, is_demo, executive_summary, actionable_ideas")
    .eq("publication_status", "published").eq("verification_status", "verified")
    .lte("published_at", new Date().toISOString()).order("briefing_date", { ascending: false });
  if (!data?.length) return localBriefings;
  return data.map((row) => ({ slug: row.slug, title: row.title, date: row.briefing_date, isDemo: row.is_demo, introduction: row.executive_summary, actionableIdeas: row.actionable_ideas, items: [] }));
}

export async function getPublishedBriefing(slug: string) {
  const supabase = createPublicServerSupabaseClient();
  if (!supabase) return getLocalBriefing(slug);
  const { data: briefing } = await supabase.from("briefings")
    .select("id, slug, title, briefing_date, is_demo, executive_summary, actionable_ideas, seo_title, seo_description, canonical_url, open_graph_title, open_graph_description, twitter_title, twitter_description, structured_data_type, reading_time_minutes, featured_media_id, image_alt_text, published_at")
    .eq("slug", slug).eq("publication_status", "published").eq("verification_status", "verified").lte("published_at", new Date().toISOString()).maybeSingle();
  if (!briefing) return getLocalBriefing(slug);
  const { data: items } = await supabase.from("briefing_items").select("id, category, headline, summary, why_it_matters, actionable_takeaway, position").eq("briefing_id", briefing.id).eq("verification_status", "verified").order("position");
  const itemIds = (items ?? []).map((item) => item.id);
  const sources = itemIds.length ? (await supabase.from("briefing_sources").select("briefing_item_id, source_name, canonical_source_url, publication_date, event_date, position").in("briefing_item_id", itemIds).eq("verification_status", "verified").order("position")).data ?? [] : [];
  return { ...briefing, items: (items ?? []).map((item) => ({ ...item, sources: sources.filter((source) => source.briefing_item_id === item.id) })) };
}
