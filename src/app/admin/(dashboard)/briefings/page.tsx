import type { Metadata } from "next";
import Link from "next/link";
import { BriefingAutomationReadiness } from "@/components/admin/briefing-automation-readiness";
import { getAdminBriefings, normalizeBriefingFilters } from "@/lib/admin/briefings";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";

export const metadata: Metadata = { title: "Briefings" };

export default async function AdminBriefingsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireApprovedAdmin();
  const params = await searchParams;
  const filters = normalizeBriefingFilters(params);
  const result = await getAdminBriefings(filters);
  const hasFilters = Boolean(filters.search || filters.publication || filters.verification);
  return <>
    <header className="admin-page-heading admin-projects-heading"><div><span className="admin-page-eyebrow">Editorial CMS</span><h1>Daily briefings</h1><p>Prepare, verify, preview, and publish source-backed briefing drafts.</p></div><Link className="button button-primary" href="/admin/briefings/new">Create briefing</Link></header>
    <section className="admin-generation-notice" aria-labelledby="generation-heading"><div><span className="admin-coming-next">Test-safe mode</span><h2 id="generation-heading">AI draft generation is disabled</h2><p>The secure generation API is present, but this interface will not call OpenRouter or consume credit until live generation receives separate approval.</p></div><button className="button button-disabled" type="button" disabled>Generate with AI</button></section>
    {params.changed === "error" && <div className="admin-feedback admin-feedback-error" role="alert"><strong>Status unchanged</strong><span>The requested change could not be completed safely.</span></div>}
    <form className="admin-project-filters" method="get">
      <div className="admin-project-filter-search"><label htmlFor="briefing-search">Search briefings</label><input id="briefing-search" name="search" type="search" defaultValue={filters.search} maxLength={160} placeholder="Title or slug" /></div>
      <div><label htmlFor="briefing-publication">Publication</label><select id="briefing-publication" name="publication" defaultValue={filters.publication}><option value="">All statuses</option><option value="draft">Draft</option><option value="review">Review</option><option value="scheduled">Scheduled</option><option value="published">Published</option><option value="archived">Archived</option></select></div>
      <div><label htmlFor="briefing-verification">Verification</label><select id="briefing-verification" name="verification" defaultValue={filters.verification}><option value="">All states</option><option value="unverified">Unverified</option><option value="pending">Pending</option><option value="verified">Verified</option><option value="rejected">Rejected</option></select></div>
      <button className="button button-secondary" type="submit">Apply filters</button>{hasFilters && <Link className="admin-filter-reset" href="/admin/briefings">Clear</Link>}
    </form>
    {result.unavailable ? <section className="admin-project-state" role="status"><span className="admin-placeholder-icon">BR</span><div><h2>Briefings are unavailable</h2><p>The protected records could not be loaded safely. Retry shortly.</p></div></section> : result.briefings.length === 0 ? <section className="admin-project-state"><span className="admin-placeholder-icon">BR</span><div><h2>{hasFilters ? "No matching briefings" : "No briefing drafts yet"}</h2><p>{hasFilters ? "Change or clear the filters." : "Create a private draft when verified source material is ready."}</p></div></section> : <section className="admin-project-list" aria-label="Briefing results">
      {result.briefings.map((briefing) => <article className="admin-project-row" key={briefing.id}><div className="admin-project-row-main"><div className="admin-project-row-badges"><span data-publication={briefing.publication_status}>{briefing.publication_status}</span><span>{briefing.verification_status}</span>{briefing.is_demo && <span>demo</span>}</div><h2>{briefing.title}</h2><p>{briefing.briefing_date} · /{briefing.slug}</p><small>Updated {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(briefing.updated_at))}</small></div><div className="admin-project-row-actions"><Link className="admin-project-edit" href={`/admin/briefings/${briefing.id}`}>Open</Link>{briefing.publication_status !== "published" && <Link className="admin-project-edit" href={`/admin/briefings/${briefing.id}/edit`}>Edit</Link>}</div></article>)}
    </section>}
    {result.pages > 1 && <nav className="admin-pagination" aria-label="Briefing pages"><span>Page {filters.page} of {result.pages}</span><div>{filters.page > 1 && <Link className="button button-secondary" href={{ pathname: "/admin/briefings", query: { ...filters, page: filters.page - 1 } }}>Previous</Link>}{filters.page < result.pages && <Link className="button button-secondary" href={{ pathname: "/admin/briefings", query: { ...filters, page: filters.page + 1 } }}>Next</Link>}</div></nav>}
    <BriefingAutomationReadiness />
  </>;
}
