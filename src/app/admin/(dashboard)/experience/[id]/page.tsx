import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { changeExperiencePublicationAction } from "../actions";
import { getAdminExperience } from "@/lib/admin/experience";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";

export const metadata: Metadata = { title: "Experience preview" };
export default async function ExperiencePreviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; changed?: string }> }) {
  await requireApprovedAdmin();
  const { id } = await params;
  const [entry, query] = await Promise.all([getAdminExperience(id), searchParams]);
  if (!entry) notFound();
  return <><header className="admin-page-heading admin-projects-heading"><div><span className="admin-page-eyebrow">Anonymized preview</span><h1>{entry.title}</h1><p>{entry.industry} · {entry.publication_status}</p></div><div className="admin-heading-actions">{entry.publication_status !== "published" && <Link className="button button-secondary" href={`/admin/experience/${id}/edit`}>Edit draft</Link>}<form action={changeExperiencePublicationAction}><input type="hidden" name="experienceId" value={id} /><input type="hidden" name="publicationStatus" value={entry.publication_status === "published" ? "draft" : "published"} /><button className="button button-primary" type="submit">{entry.publication_status === "published" ? "Unpublish" : "Publish"}</button></form></div></header>{query.created === "1" && <div className="admin-feedback admin-feedback-success" role="status"><strong>Private draft created</strong><span>Review confidentiality before publishing.</span></div>}{query.changed && <div className="admin-feedback admin-feedback-success" role="status"><strong>Status updated</strong><span>The experience entry is now {query.changed}.</span></div>}<section className="admin-briefing-summary"><span className="admin-briefing-status" data-status={entry.publication_status}>{entry.publication_status}</span><h2>Summary</h2><p>{entry.summary}</p><h2>Business challenge</h2><p>{entry.business_challenge}</p><h2>Confidentiality notice</h2><p>{entry.confidentiality_notice}</p>{entry.responsibilities.length > 0 && <><h2>Responsibilities</h2><ul>{entry.responsibilities.map((item: string) => <li key={item}>{item}</li>)}</ul></>}</section><footer className="admin-detail-footer"><Link href="/admin/experience">Back to experience</Link><span>Position {entry.position}</span></footer></>;
}
