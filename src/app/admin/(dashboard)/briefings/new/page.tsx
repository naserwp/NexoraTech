import type { Metadata } from "next";
import Link from "next/link";
import { BriefingForm } from "@/components/admin/briefing-form";
import { createBriefingAction } from "../actions";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";
import { getPublishedMediaOptions } from "@/lib/admin/briefings";

export const metadata: Metadata = { title: "Create briefing" };
export default async function NewBriefingPage() {
  await requireApprovedAdmin();
  const mediaOptions = await getPublishedMediaOptions();
  return <><header className="admin-page-heading"><div><span className="admin-page-eyebrow">Private draft</span><h1>Create briefing</h1><p>Create editorial metadata without publishing or invoking an AI provider.</p></div><Link className="button button-secondary" href="/admin/briefings">Back to briefings</Link></header><BriefingForm action={createBriefingAction} submitLabel="Create private draft" mediaOptions={mediaOptions} /></>;
}
