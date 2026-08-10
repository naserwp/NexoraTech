import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BriefingPublicationControl } from "@/components/admin/briefing-publication-control";
import { BriefingContentManager } from "@/components/admin/briefing-content-manager";
import { MediaRelationsManager } from "@/components/admin/media-relations-manager";
import { getAdminBriefing } from "@/lib/admin/briefings";
import { getContentMediaManager } from "@/lib/admin/media";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";

export const metadata: Metadata = { title: "Briefing preview" };

function Status({ children, value }: { children: React.ReactNode; value: string }) {
  return <span className="admin-briefing-status" data-status={value}>{children}</span>;
}

export default async function BriefingDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; changed?: string; audit?: string; content?: string }> }) {
  await requireApprovedAdmin();
  const { id } = await params;
  const record = await getAdminBriefing(id);
  if (!record) notFound();
  const query = await searchParams;
  const { briefing, items, sources } = record;
  const mediaRelationships = await getContentMediaManager("briefing", id);
  const sourceMap = new Map<string, typeof sources>();
  for (const source of sources) sourceMap.set(source.briefing_item_id, [...(sourceMap.get(source.briefing_item_id) ?? []), source]);
  const allItemsVerified = items.length > 0 && items.every((item) => item.verification_status === "verified");
  const allSourcesVerified = sources.length > 0 && sources.every((source) => source.verification_status === "verified");
  const everyItemHasSource = items.every((item) => (sourceMap.get(item.id)?.length ?? 0) > 0);
  const mediaReady = !briefing.featured_media_id || Boolean(briefing.image_alt_text);
  const seoReady = Boolean(briefing.seo_title && briefing.seo_description);
  const canPublish = briefing.verification_status === "verified" && allItemsVerified && allSourcesVerified && everyItemHasSource && mediaReady && seoReady;
  const qualityGates = [
    { label: "Briefing verified", passed: briefing.verification_status === "verified" },
    { label: "Source-backed items present", passed: items.length > 0 && everyItemHasSource },
    { label: "Every item verified", passed: allItemsVerified },
    { label: "Every source verified", passed: allSourcesVerified },
    { label: "SEO title ready", passed: Boolean(briefing.seo_title) },
    { label: "Meta description ready", passed: Boolean(briefing.seo_description) },
    { label: "Featured image and alt text", passed: mediaReady },
    { label: "Duplicate and unsupported-claim review", passed: false, unavailable: true },
    { label: "Notification delivery", passed: false, unavailable: true },
  ];
  return <>
    <header className="admin-page-heading admin-projects-heading"><div><span className="admin-page-eyebrow">Editorial preview</span><h1>{briefing.title}</h1><p>{briefing.briefing_date} · Private administrator view</p></div><div className="admin-heading-actions">{briefing.publication_status !== "published" && <Link className="button button-secondary" href={`/admin/briefings/${id}/edit`}>Edit draft</Link>}<BriefingPublicationControl id={id} title={briefing.title} status={briefing.publication_status} canPublish={canPublish} /></div></header>
    {query.created === "1" && <div className="admin-feedback admin-feedback-success" role="status"><strong>Private draft created</strong><span>Add and verify source-backed content before publication.</span></div>}
    {query.changed === "published" && <div className="admin-feedback admin-feedback-success" role="status"><strong>Briefing published</strong><span>The database publication guard accepted the verified briefing.</span></div>}
    {query.changed === "draft" && <div className="admin-feedback admin-feedback-success" role="status"><strong>Briefing unpublished</strong><span>The briefing returned to private draft status.</span></div>}
    {query.changed === "guarded" && <div className="admin-feedback admin-feedback-error" role="alert"><strong>Publication blocked</strong><span>Every briefing, item, and source must pass verification before publication.</span></div>}
    {query.audit === "warning" && <div className="admin-feedback admin-feedback-warning" role="status"><strong>Audit warning</strong><span>The action succeeded, but its audit record was unavailable.</span></div>}
    {query.content && <div className={query.content === "error" || query.content === "invalid" || query.content === "blocked" ? "admin-feedback admin-feedback-error" : "admin-feedback admin-feedback-success"} role="status"><strong>Structured content</strong><span>{query.content.replaceAll("-", " ")}.</span></div>}
    <section className="admin-briefing-summary"><div className="admin-briefing-statuses"><Status value={briefing.publication_status}>Publication: {briefing.publication_status}</Status><Status value={briefing.verification_status}>Verification: {briefing.verification_status}</Status>{briefing.is_demo && <Status value="demo">Demonstration</Status>}</div><h2>Executive summary</h2><p>{briefing.executive_summary}</p>{briefing.categories.length > 0 && <div className="admin-briefing-tags">{briefing.categories.map((category: string) => <span key={category}>{category}</span>)}</div>}</section>
    {!canPublish && briefing.publication_status !== "published" && <aside className="admin-verification-guard"><strong>Publication is not available yet</strong><p>The parent briefing, every item, and every attached source must be verified. Each item must also have at least one verified source.</p></aside>}
    {briefing.publication_status !== "published" && <BriefingContentManager briefingId={id} items={items} />}
    <MediaRelationsManager kind="briefing" contentId={id} {...mediaRelationships} />
    <section className="admin-quality-gates" aria-labelledby="quality-gates-heading"><div className="admin-section-heading"><div><h2 id="quality-gates-heading">Publication quality gates</h2><p>Database-backed checks and accurately disabled future requirements.</p></div></div><ul>{qualityGates.map((gate) => <li key={gate.label} data-passed={gate.passed} data-unavailable={gate.unavailable ?? false}><span aria-hidden="true">{gate.unavailable ? "—" : gate.passed ? "✓" : "!"}</span><div><strong>{gate.label}</strong><small>{gate.unavailable ? "Backend support not yet available" : gate.passed ? "Ready" : "Action required"}</small></div></li>)}</ul></section>
    {record.relatedUnavailable ? <section className="admin-project-state" role="status"><div><h2>Supporting content unavailable</h2><p>Items and sources could not be loaded safely. Retry before taking editorial action.</p></div></section> : items.length === 0 ? <section className="admin-project-state"><span className="admin-placeholder-icon">BR</span><div><h2>No briefing items yet</h2><p>This metadata-only draft has no source-backed items. The disabled AI control will not create any until live generation is separately approved.</p></div></section> : <section className="admin-briefing-items" aria-labelledby="briefing-items-heading"><div className="admin-section-heading"><div><h2 id="briefing-items-heading">Briefing items</h2><p>Source and verification details from the protected database.</p></div></div>{items.map((item, index) => <article className="admin-briefing-item" key={item.id}><div className="admin-briefing-item-top"><span>{String(index + 1).padStart(2, "0")} · {item.category}</span><Status value={item.verification_status}>{item.verification_status}</Status></div><h3>{item.headline}</h3><h4>Summary</h4><p>{item.summary}</p><h4>Why it matters</h4><p>{item.why_it_matters}</p>{item.actionable_takeaway && <><h4>Actionable takeaway</h4><p>{item.actionable_takeaway}</p></>}<div className="admin-source-list"><h4>Sources</h4>{(sourceMap.get(item.id) ?? []).length === 0 ? <p className="admin-source-empty">No source attached.</p> : <ul>{(sourceMap.get(item.id) ?? []).map((source) => <li key={source.id}><div><strong>{source.source_name}</strong><span>Published {source.publication_date} · Event {source.event_date}</span></div><div><Status value={source.verification_status}>{source.verification_status}</Status><a href={source.canonical_source_url} target="_blank" rel="noopener noreferrer">Open source ↗</a></div></li>)}</ul>}</div></article>)}</section>}
    {briefing.actionable_ideas.length > 0 && <section className="admin-briefing-summary"><h2>Actionable ideas</h2><ul>{briefing.actionable_ideas.map((idea: string) => <li key={idea}>{idea}</li>)}</ul></section>}
    <footer className="admin-detail-footer"><Link href="/admin/briefings">Back to briefings</Link><span>Updated {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(briefing.updated_at))}</span></footer>
  </>;
}
