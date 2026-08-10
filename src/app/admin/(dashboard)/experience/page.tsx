import type { Metadata } from "next";
import Link from "next/link";
import { getAdminExperiences } from "@/lib/admin/experience";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";

export const metadata: Metadata = { title: "Experience management" };

export default async function AdminExperiencePage() {
  await requireApprovedAdmin();
  const result = await getAdminExperiences();
  return <>
    <header className="admin-page-heading admin-projects-heading"><div><span className="admin-page-eyebrow">Confidentiality-first CMS</span><h1>Experience</h1><p>Manage anonymized professional experience without exposing employers, clients or private product identities.</p></div><Link className="button button-primary" href="/admin/experience/new">Create private draft</Link></header>
    {result.unavailable ? <section className="admin-project-state" role="status"><div><h2>Experience data unavailable</h2><p>The protected data source could not be loaded safely.</p></div></section> : result.rows.length === 0 ? <section className="admin-project-state"><span className="admin-placeholder-icon">EX</span><div><h2>No database experience entries</h2><p>The approved local anonymized experience remains public. Create a private draft when reviewed content is ready.</p></div></section> : <section className="admin-project-list" aria-label="Experience entries">{result.rows.map((row) => <article className="admin-project-row" key={row.id}><div><span className="admin-project-category">{row.industry}</span><h2>{row.title}</h2><p>Position {row.position} · {row.publication_status}</p></div><div className="admin-project-row-actions"><Link className="button button-secondary" href={`/admin/experience/${row.id}`}>Preview</Link>{row.publication_status !== "published" && <Link className="button button-secondary" href={`/admin/experience/${row.id}/edit`}>Edit</Link>}</div></article>)}</section>}
  </>;
}
