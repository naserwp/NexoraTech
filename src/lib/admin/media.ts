import "server-only";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const mediaKinds = ["project", "article", "briefing"] as const;
export type MediaKind = (typeof mediaKinds)[number];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function validMediaId(value: unknown): value is string { return typeof value === "string" && uuid.test(value); }
export function validMediaKind(value: unknown): value is MediaKind { return typeof value === "string" && mediaKinds.includes(value as MediaKind); }

export async function getMediaCatalogue(search = "", status = "") {
  const db = await createServerSupabaseClient();
  if (!db) return { assets: [], unavailable: true };
  let query = db.from("media_assets").select("id,storage_bucket,storage_path,alt_text,caption,attribution,source_url,mime_type,byte_size,width,height,visibility,publication_status,created_at").order("created_at", { ascending: false });
  if (["draft", "published"].includes(status)) query = query.eq("publication_status", status);
  const { data, error } = await query;
  const assets = data ?? [];
  const ids = assets.map((asset) => asset.id);
  const [projects, articles, briefings, gallery] = ids.length ? await Promise.all([
    db.from("projects").select("id,title,cover_media_id,thumbnail_media_id").or(ids.map((id) => `cover_media_id.eq.${id},thumbnail_media_id.eq.${id}`).join(",")),
    db.from("articles").select("id,title,featured_media_id").in("featured_media_id", ids),
    db.from("briefings").select("id,title,featured_media_id").in("featured_media_id", ids),
    db.from("content_media_items").select("id,media_asset_id,project_id,article_id,briefing_id").in("media_asset_id", ids),
  ]) : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];
  const needle = search.toLowerCase();
  return { unavailable: Boolean(error), assets: assets.filter((asset) => !needle || [asset.alt_text, asset.caption, asset.attribution, asset.source_url, asset.mime_type, asset.storage_path].some((value) => String(value || "").toLowerCase().includes(needle))).map((asset) => ({
    ...asset,
    usage: [
      ...(projects.data ?? []).filter((p) => p.cover_media_id === asset.id || p.thumbnail_media_id === asset.id).map((p) => `Project: ${p.title}`),
      ...(articles.data ?? []).filter((a) => a.featured_media_id === asset.id).map((a) => `Article: ${a.title}`),
      ...(briefings.data ?? []).filter((b) => b.featured_media_id === asset.id).map((b) => `Briefing: ${b.title}`),
      ...(gallery.data ?? []).filter((g) => g.media_asset_id === asset.id).map((g) => `Gallery: ${g.project_id ? "project" : g.article_id ? "article" : "briefing"}`),
    ],
  })) };
}

export async function getMediaAsset(id: string) {
  if (!validMediaId(id)) return null;
  const result = await getMediaCatalogue();
  return result.assets.find((asset) => asset.id === id) ?? null;
}

export async function getContentMediaManager(kind: MediaKind, contentId: string) {
  if (!validMediaId(contentId)) return { options: [], gallery: [], unavailable: true };
  const db = await createServerSupabaseClient();
  if (!db) return { options: [], gallery: [], unavailable: true };
  const parentColumn = `${kind}_id`;
  const [options, gallery] = await Promise.all([
    db.from("media_assets").select("id,alt_text,caption,storage_path").eq("visibility", "public").eq("publication_status", "published").not("alt_text", "is", null).order("created_at", { ascending: false }).limit(200),
    db.from("content_media_items").select("id,media_asset_id,position,alt_text,caption,media_assets(id,alt_text,caption,storage_path)").eq(parentColumn, contentId).order("position", { ascending: true }),
  ]);
  return { options: options.data ?? [], gallery: gallery.data ?? [], unavailable: Boolean(options.error || gallery.error) };
}
