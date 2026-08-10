"use client";

import { useActionState } from "react";
import type { BriefingActionState, BriefingFormValues } from "@/lib/admin/briefings";

const initialState: BriefingActionState = { status: "idle", message: "", fieldErrors: {} };

export function BriefingForm({ action, initial, submitLabel }: {
  action: (state: BriefingActionState, formData: FormData) => Promise<BriefingActionState>;
  initial?: Partial<BriefingFormValues>;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const field = (name: string) => state.fieldErrors[name];
  return (
    <form className="admin-project-form" action={formAction} noValidate>
      {state.status === "error" && <div className="admin-feedback admin-feedback-error" role="alert"><strong>Unable to save</strong><span>{state.message}</span></div>}
      <section className="admin-form-section">
        <div className="admin-form-section-heading"><span>01</span><div><h2>Briefing identity</h2><p>Core editorial metadata. New briefings always remain private drafts.</p></div></div>
        <div className="admin-form-grid admin-form-grid-two">
          <Field label="Briefing date" name="briefingDate" error={field("briefingDate")}><input name="briefingDate" id="briefingDate" type="date" required defaultValue={initial?.briefingDate} /></Field>
          <Field label="Slug" name="slug" error={field("slug")}><input name="slug" id="slug" required maxLength={180} defaultValue={initial?.slug} placeholder="daily-briefing-2026-08-10" /></Field>
        </div>
        <Field label="Title" name="title" error={field("title")}><input name="title" id="title" required maxLength={180} defaultValue={initial?.title} /></Field>
        <Field label="Executive summary" name="executiveSummary" error={field("executiveSummary")}><textarea name="executiveSummary" id="executiveSummary" required maxLength={10000} rows={7} defaultValue={initial?.executiveSummary} /></Field>
      </section>
      <section className="admin-form-section">
        <div className="admin-form-section-heading"><span>02</span><div><h2>Editorial context</h2><p>One category or actionable idea per line. Verification is an explicit human editorial decision.</p></div></div>
        <div className="admin-form-grid admin-form-grid-two">
          <Field label="Categories" name="categories" error={field("categories")}><textarea name="categories" id="categories" rows={6} defaultValue={initial?.categories} /></Field>
          <Field label="Actionable ideas" name="actionableIdeas" error={field("actionableIdeas")}><textarea name="actionableIdeas" id="actionableIdeas" rows={6} defaultValue={initial?.actionableIdeas} /></Field>
        </div>
        <Field label="Editorial notes" name="editorialNotes" error={field("editorialNotes")}><textarea name="editorialNotes" id="editorialNotes" rows={5} maxLength={10000} defaultValue={initial?.editorialNotes} /></Field>
        <Field label="Verification status" name="verificationStatus" error={field("verificationStatus")}>
          <select name="verificationStatus" id="verificationStatus" defaultValue={initial?.verificationStatus ?? "unverified"}>
            <option value="unverified">Unverified</option><option value="pending">Pending verification</option><option value="verified">Verified</option><option value="rejected">Rejected</option>
          </select>
        </Field>
      </section>
      <section className="admin-form-section">
        <div className="admin-form-section-heading"><span>03</span><div><h2>Search presentation</h2><p>Optional metadata used only after a verified briefing is published.</p></div></div>
        <Field label="SEO title" name="seoTitle" error={field("seoTitle")}><input name="seoTitle" id="seoTitle" maxLength={70} defaultValue={initial?.seoTitle} /></Field>
        <Field label="SEO description" name="seoDescription" error={field("seoDescription")}><textarea name="seoDescription" id="seoDescription" rows={3} maxLength={170} defaultValue={initial?.seoDescription} /></Field>
      </section>
      <div className="admin-form-actions"><button className="button button-primary" type="submit" disabled={pending}>{pending ? "Saving…" : submitLabel}</button></div>
    </form>
  );
}

function Field({ label, name, error, children }: { label: string; name: string; error?: string; children: React.ReactNode }) {
  return <div className="admin-project-field" data-invalid={Boolean(error)}><label htmlFor={name}>{label}</label>{children}{error && <span className="admin-project-field-error" role="alert">{error}</span>}</div>;
}
