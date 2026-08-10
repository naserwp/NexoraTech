import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BriefingForm } from "@/components/admin/briefing-form";
import { getAdminBriefing } from "@/lib/admin/briefings";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";
import { updateBriefingAction } from "../../actions";

export const metadata: Metadata = { title: "Edit briefing" };
export default async function EditBriefingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ updated?: string; audit?: string }> }) {
  await requireApprovedAdmin();
  const { id } = await params;
  const record = await getAdminBriefing(id);
  if (!record || record.briefing.publication_status === "published") notFound();
  const query = await searchParams;
  const b = record.briefing;
  const action = updateBriefingAction.bind(null, id);
  return <><header className="admin-page-heading"><div><span className="admin-page-eyebrow">Draft editor</span><h1>Edit briefing</h1><p>Update metadata while the briefing remains outside public routes.</p></div><Link className="button button-secondary" href={`/admin/briefings/${id}`}>Open preview</Link></header>{query.updated === "1" && <div className="admin-feedback admin-feedback-success" role="status"><strong>Draft updated</strong><span>The briefing changes were saved.</span></div>}{query.audit === "warning" && <div className="admin-feedback admin-feedback-warning" role="status"><strong>Audit warning</strong><span>The draft was saved, but its audit entry was unavailable.</span></div>}<BriefingForm action={action} submitLabel="Save briefing" initial={{ briefingDate: b.briefing_date, title: b.title, slug: b.slug, executiveSummary: b.executive_summary, categories: b.categories.join("\n"), actionableIdeas: b.actionable_ideas.join("\n"), editorialNotes: b.editorial_notes ?? "", seoTitle: b.seo_title ?? "", seoDescription: b.seo_description ?? "", verificationStatus: b.verification_status }} /></>;
}
