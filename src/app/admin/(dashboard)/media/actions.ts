"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";
import { validMediaId, validMediaKind, type MediaKind } from "@/lib/admin/media";

function text(form: FormData, name: string, max: number) { return String(form.get(name) ?? "").trim().slice(0, max + 1); }
function returnPath(kind: MediaKind, id: string) { return kind === "project" ? `/admin/projects/${id}/edit` : `/admin/${kind}s/${id}`; }
async function audit(supabase: Awaited<ReturnType<typeof requireApprovedAdmin>>["supabase"], actor: string, action: string, record: string, data: object) { await supabase.from("audit_logs").insert({ actor_id: actor, action, table_name: "content_media_items", record_id: record, new_data: data }); }

export async function updateMediaMetadataAction(form: FormData) {
  const id = form.get("mediaId"); const alt = text(form, "altText", 500); const caption = text(form, "caption", 1000); const attribution = text(form, "attribution", 500); const sourceUrl = text(form, "sourceUrl", 2048);
  if (!validMediaId(id) || alt.length > 500 || caption.length > 1000 || attribution.length > 500 || (sourceUrl && !/^https:\/\//.test(sourceUrl))) redirect(`/admin/media/${id}?updated=invalid`);
  const { supabase, user } = await requireApprovedAdmin();
  const { error } = await supabase.from("media_assets").update({ alt_text: alt || null, caption: caption || null, attribution: attribution || null, source_url: sourceUrl || null }).eq("id", id);
  if (error) redirect(`/admin/media/${id}?updated=error`);
  await audit(supabase, user.id, "media.metadata.update", id, { alt_text: Boolean(alt), caption: Boolean(caption), attribution: Boolean(attribution), source_url: Boolean(sourceUrl) });
  revalidatePath("/admin/media"); redirect(`/admin/media/${id}?updated=1`);
}

export async function addGalleryMediaAction(form: FormData) {
  const kind = form.get("kind"); const contentId = form.get("contentId"); const mediaId = form.get("mediaId"); const alt = text(form, "altText", 500); const caption = text(form, "caption", 1000);
  if (!validMediaKind(kind) || !validMediaId(contentId) || !validMediaId(mediaId) || alt.length > 500 || caption.length > 1000) redirect("/admin/media?gallery=invalid");
  const { supabase, user } = await requireApprovedAdmin();
  const { data: asset } = await supabase.from("media_assets").select("id").eq("id", mediaId).eq("visibility", "public").eq("publication_status", "published").maybeSingle();
  if (!asset) redirect(`${returnPath(kind, contentId)}?media=blocked`);
  const column = `${kind}_id`; const { data: last } = await supabase.from("content_media_items").select("position").eq(column, contentId).order("position", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await supabase.from("content_media_items").insert({ [column]: contentId, media_asset_id: mediaId, position: (last?.position ?? -1) + 1, alt_text: alt || null, caption: caption || null, created_by: user.id }).select("id").single();
  if (error || !data) redirect(`${returnPath(kind, contentId)}?media=${error?.code === "23505" ? "duplicate" : "error"}`);
  await audit(supabase, user.id, "media.gallery.add", data.id, { kind, content_id: contentId, media_asset_id: mediaId });
  revalidatePath(returnPath(kind, contentId)); redirect(`${returnPath(kind, contentId)}?media=added`);
}

export async function setFeaturedMediaAction(form: FormData) {
  const kind = form.get("kind"); const contentId = form.get("contentId"); const rawMediaId = String(form.get("mediaId") ?? ""); const role = String(form.get("role") ?? "featured");
  if (!validMediaKind(kind) || !validMediaId(contentId) || (rawMediaId && !validMediaId(rawMediaId)) || (kind === "project" ? !["cover", "thumbnail"].includes(role) : role !== "featured")) redirect("/admin/media?featured=invalid");
  const { supabase, user } = await requireApprovedAdmin();
  let asset: { id: string; alt_text: string | null; caption: string | null; attribution: string | null } | null = null;
  if (rawMediaId) { const result = await supabase.from("media_assets").select("id,alt_text,caption,attribution").eq("id", rawMediaId).eq("visibility", "public").eq("publication_status", "published").maybeSingle(); asset = result.data; if (!asset) redirect(`${returnPath(kind, contentId)}?media=blocked`); }
  const table = kind === "project" ? "projects" : kind === "article" ? "articles" : "briefings";
  const payload = kind === "project" ? { [role === "cover" ? "cover_media_id" : "thumbnail_media_id"]: asset?.id ?? null } : kind === "article" ? { featured_media_id: asset?.id ?? null, image_alt_text: asset?.alt_text ?? null, image_caption: asset?.caption ?? null, image_attribution: asset?.attribution ?? null } : { featured_media_id: asset?.id ?? null, image_alt_text: asset?.alt_text ?? null, image_attribution: asset?.attribution ?? null };
  const { data: updated, error } = await supabase.from(table).update(payload).eq("id", contentId).select("id").maybeSingle();
  if (error || !updated) redirect(`${returnPath(kind, contentId)}?media=error`);
  await audit(supabase, user.id, "media.featured.assign", contentId, { kind, role, media_asset_id: asset?.id ?? null });
  revalidatePath(returnPath(kind, contentId)); redirect(`${returnPath(kind, contentId)}?media=featured`);
}

export async function changeGalleryMediaAction(form: FormData) {
  const kind = form.get("kind"); const contentId = form.get("contentId"); const itemId = form.get("itemId"); const direction = form.get("direction");
  if (!validMediaKind(kind) || !validMediaId(contentId) || !validMediaId(itemId) || !["up", "down", "remove"].includes(String(direction))) redirect("/admin/media?gallery=invalid");
  const { supabase, user } = await requireApprovedAdmin(); const column = `${kind}_id`;
  const { data: items } = await supabase.from("content_media_items").select("id,position").eq(column, contentId).order("position"); const list = items ?? []; const index = list.findIndex((item) => item.id === itemId);
  if (index < 0) redirect(`${returnPath(kind, contentId)}?media=blocked`);
  if (direction === "remove") { const { error } = await supabase.from("content_media_items").delete().eq("id", itemId).eq(column, contentId); if (error) redirect(`${returnPath(kind, contentId)}?media=error`); }
  else { const { data: reordered, error } = await supabase.rpc("reorder_content_media_item", { p_item_id: itemId, p_direction: direction }); if (error || reordered !== true) redirect(`${returnPath(kind, contentId)}?media=error`); }
  await audit(supabase, user.id, `media.gallery.${direction}`, itemId, { kind, content_id: contentId });
  revalidatePath(returnPath(kind, contentId)); redirect(`${returnPath(kind, contentId)}?media=${direction}`);
}
