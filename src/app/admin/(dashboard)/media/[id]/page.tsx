import Link from "next/link";
import { notFound } from "next/navigation";
import { getMediaAsset } from "@/lib/admin/media";
import { updateMediaMetadataAction } from "../actions";

export default async function MediaDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ updated?: string }> }) {
  const asset = await getMediaAsset((await params).id); if (!asset) notFound(); const query = await searchParams;
  return <><header className="admin-page-heading"><div><span className="admin-page-eyebrow">Protected catalogue</span><h1>Media metadata</h1><p>Storage identity and bytes are immutable. Editorial metadata can be updated safely.</p></div><Link className="button button-secondary" href="/admin/media">Back to media</Link></header>
    {query.updated === "1" && <p className="admin-feedback admin-feedback-success" role="status">Media metadata updated.</p>}{query.updated === "error" && <p className="admin-feedback admin-feedback-error" role="alert">Metadata could not be updated.</p>}
    <section className="admin-form-section"><dl className="meta-list"><div><dt>Type</dt><dd>{asset.mime_type}</dd></div><div><dt>Dimensions</dt><dd>{asset.width && asset.height ? `${asset.width} × ${asset.height}` : "Unavailable"}</dd></div><div><dt>Usage</dt><dd>{asset.usage.length ? asset.usage.join("; ") : "Orphan candidate — not automatically deleted"}</dd></div></dl>
      <form action={updateMediaMetadataAction} className="admin-project-form"><input type="hidden" name="mediaId" value={asset.id}/><label className="admin-project-field"><span>Default alt text</span><textarea name="altText" maxLength={500} defaultValue={asset.alt_text ?? ""}/></label><label className="admin-project-field"><span>Caption</span><textarea name="caption" maxLength={1000} defaultValue={asset.caption ?? ""}/></label><label className="admin-project-field"><span>Attribution</span><input name="attribution" maxLength={500} defaultValue={asset.attribution ?? ""}/></label><label className="admin-project-field"><span>Source HTTPS URL</span><input name="sourceUrl" type="url" maxLength={2048} defaultValue={asset.source_url ?? ""}/></label><div className="admin-form-actions"><button className="button button-primary">Save metadata</button><button className="button button-secondary" disabled>Physical deletion unavailable while reference-safe cleanup remains deferred</button></div></form>
    </section></>;
}
