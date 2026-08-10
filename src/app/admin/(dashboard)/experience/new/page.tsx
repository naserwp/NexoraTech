import type { Metadata } from "next";
import Link from "next/link";
import { ExperienceForm } from "@/components/admin/experience-form";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";
import { createExperienceAction } from "../actions";

export const metadata: Metadata = { title: "Create experience" };
export default async function NewExperiencePage() {
  await requireApprovedAdmin();
  return <><header className="admin-page-heading"><div><span className="admin-page-eyebrow">Private draft</span><h1>Create experience</h1><p>Use anonymized, claim-safe content only.</p></div><Link className="button button-secondary" href="/admin/experience">Back to experience</Link></header><ExperienceForm action={createExperienceAction} submitLabel="Create private draft" /></>;
}
