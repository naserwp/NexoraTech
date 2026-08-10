"use client";

import { useActionState } from "react";
import type { ExperienceActionState } from "@/lib/admin/experience";

const emptyExperienceState: ExperienceActionState = { status: "idle", message: "", fieldErrors: {} };

export function ExperienceForm({ action, initial, submitLabel }: {
  action: (state: ExperienceActionState, formData: FormData) => Promise<ExperienceActionState>;
  initial?: Record<string, string>;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, emptyExperienceState);
  const field = (name: string) => state.fieldErrors[name];
  return <form className="admin-project-form" action={formAction} noValidate>
    {state.status === "error" && <div className="admin-feedback admin-feedback-error" role="alert"><strong>Unable to save</strong><span>{state.message}</span></div>}
    <section className="admin-form-section"><div className="admin-form-section-heading"><span>01</span><div><h2>Anonymized identity</h2><p>Never enter an employer, client, private product, logo or identifying domain.</p></div></div>
      <div className="admin-form-grid admin-form-grid-two"><Field label="Title" name="title" error={field("title")}><input id="title" name="title" required maxLength={160} defaultValue={initial?.title} /></Field><Field label="Slug" name="slug" error={field("slug")}><input id="slug" name="slug" required maxLength={180} defaultValue={initial?.slug} /></Field><Field label="Industry" name="industry" error={field("industry")}><input id="industry" name="industry" required maxLength={160} defaultValue={initial?.industry} /></Field><Field label="Position" name="position" error={field("position")}><input id="position" name="position" type="number" min={0} defaultValue={initial?.position ?? "0"} /></Field></div>
      <Field label="Summary" name="summary" error={field("summary")}><textarea id="summary" name="summary" required maxLength={500} rows={4} defaultValue={initial?.summary} /></Field>
      <Field label="Business challenge" name="businessChallenge" error={field("businessChallenge")}><textarea id="businessChallenge" name="businessChallenge" required maxLength={10000} rows={6} defaultValue={initial?.businessChallenge} /></Field>
      <Field label="Confidentiality notice" name="confidentialityNotice" error={field("confidentialityNotice")}><textarea id="confidentialityNotice" name="confidentialityNotice" required maxLength={2000} rows={3} defaultValue={initial?.confidentialityNotice ?? "Details are intentionally anonymized to protect employer and client confidentiality."} /></Field>
    </section>
    <section className="admin-form-section"><div className="admin-form-section-heading"><span>02</span><div><h2>Contribution</h2><p>Use one reviewed, non-identifying statement per line.</p></div></div>
      <Field label="Responsibilities" name="responsibilities" error={field("responsibilities")}><textarea id="responsibilities" name="responsibilities" rows={7} defaultValue={initial?.responsibilities} /></Field>
      <div className="admin-form-grid admin-form-grid-two"><Field label="Skills and tools" name="skillsTools" error={field("skillsTools")}><textarea id="skillsTools" name="skillsTools" rows={6} defaultValue={initial?.skillsTools} /></Field><Field label="Contribution labels" name="contributionLabels" error={field("contributionLabels")}><textarea id="contributionLabels" name="contributionLabels" rows={6} defaultValue={initial?.contributionLabels} /></Field></div>
    </section>
    <section className="admin-form-section"><div className="admin-form-section-heading"><span>03</span><div><h2>Search presentation</h2><p>Optional metadata used only after publication.</p></div></div><div className="admin-form-grid admin-form-grid-two"><Field label="SEO title" name="seoTitle" error={field("seoTitle")}><input id="seoTitle" name="seoTitle" maxLength={70} defaultValue={initial?.seoTitle} /></Field><Field label="SEO description" name="seoDescription" error={field("seoDescription")}><textarea id="seoDescription" name="seoDescription" maxLength={170} rows={3} defaultValue={initial?.seoDescription} /></Field><Field label="Canonical HTTPS URL" name="canonicalUrl" error={field("canonicalUrl")}><input id="canonicalUrl" name="canonicalUrl" type="url" maxLength={2048} defaultValue={initial?.canonicalUrl} /></Field><Field label="Open Graph title" name="openGraphTitle" error={field("openGraphTitle")}><input id="openGraphTitle" name="openGraphTitle" maxLength={95} defaultValue={initial?.openGraphTitle} /></Field><Field label="Open Graph description" name="openGraphDescription" error={field("openGraphDescription")}><textarea id="openGraphDescription" name="openGraphDescription" maxLength={300} rows={3} defaultValue={initial?.openGraphDescription} /></Field><Field label="X / Twitter title" name="twitterTitle" error={field("twitterTitle")}><input id="twitterTitle" name="twitterTitle" maxLength={70} defaultValue={initial?.twitterTitle} /></Field><Field label="X / Twitter description" name="twitterDescription" error={field("twitterDescription")}><textarea id="twitterDescription" name="twitterDescription" maxLength={200} rows={3} defaultValue={initial?.twitterDescription} /></Field></div></section>
    <div className="admin-form-actions"><button className="button button-primary" disabled={pending} type="submit">{pending ? "Saving…" : submitLabel}</button></div>
  </form>;
}

function Field({ label, name, error, children }: { label: string; name: string; error?: string; children: React.ReactNode }) {
  return <div className="admin-project-field" data-invalid={Boolean(error)}><label htmlFor={name}>{label}</label>{children}{error && <span className="admin-project-field-error" role="alert">{error}</span>}</div>;
}
