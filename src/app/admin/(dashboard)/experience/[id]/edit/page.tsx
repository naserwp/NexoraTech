import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExperienceForm } from "@/components/admin/experience-form";
import { getAdminExperience } from "@/lib/admin/experience";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";
import { updateExperienceAction } from "../../actions";

export const metadata: Metadata = { title: "Edit experience" };
export default async function EditExperiencePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ updated?: string }> }) {
  await requireApprovedAdmin();
  const { id } = await params;
  const [entry, query] = await Promise.all([getAdminExperience(id), searchParams]);
  if (!entry || entry.publication_status === "published") notFound();
  return <><header className="admin-page-heading"><div><span className="admin-page-eyebrow">Draft editor</span><h1>Edit experience</h1><p>Preserve the anonymized public-content boundary.</p></div><Link className="button button-secondary" href={`/admin/experience/${id}`}>Open preview</Link></header>{query.updated === "1" && <div className="admin-feedback admin-feedback-success" role="status"><strong>Draft updated</strong><span>The anonymized experience was saved.</span></div>}<ExperienceForm action={updateExperienceAction.bind(null, id)} submitLabel="Save experience" initial={{ title: entry.title, slug: entry.slug, industry: entry.industry, summary: entry.summary, businessChallenge: entry.business_challenge, confidentialityNotice: entry.confidentiality_notice, responsibilities: entry.responsibilities.join("\n"), skillsTools: entry.skills_tools.join("\n"), contributionLabels: entry.contribution_labels.join("\n"), position: String(entry.position), seoTitle: entry.seo_title ?? "", seoDescription: entry.seo_description ?? "" }} /></>;
}
