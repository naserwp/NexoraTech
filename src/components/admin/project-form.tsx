"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  initialProjectActionState,
  projectStageLabels,
  projectStageValues,
  type ProjectActionState,
  type ProjectFormField,
  type ProjectFormValues,
} from "@/data/project-admin";

type ProjectFormProps = {
  action: (
    state: ProjectActionState,
    formData: FormData,
  ) => Promise<ProjectActionState>;
  initialValues: ProjectFormValues;
  submitLabel: string;
};

type FieldProps = {
  field: ProjectFormField;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
};

function Field({ field, label, hint, error, children }: FieldProps) {
  const errorId = error ? `${field}-error` : undefined;
  const hintId = hint ? `${field}-hint` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="admin-project-field" data-invalid={Boolean(error)}>
      <label htmlFor={field}>{label}</label>
      {hint && (
        <span className="admin-project-hint" id={hintId}>
          {hint}
        </span>
      )}
      <div data-field-control data-describedby={describedBy}>
        {children}
      </div>
      {error && (
        <span className="admin-project-field-error" id={errorId}>
          {error}
        </span>
      )}
    </div>
  );
}

export function ProjectForm({
  action,
  initialValues,
  submitLabel,
}: ProjectFormProps) {
  const [state, formAction, pending] = useActionState(
    action,
    initialProjectActionState,
  );

  function describedBy(field: ProjectFormField, hint = false) {
    return [
      hint ? `${field}-hint` : "",
      state.fieldErrors[field] ? `${field}-error` : "",
    ]
      .filter(Boolean)
      .join(" ") || undefined;
  }

  return (
    <form className="admin-project-form" action={formAction} noValidate>
      {state.status === "error" && (
        <div className="admin-feedback admin-feedback-error" role="alert">
          <strong>Project not saved</strong>
          <span>{state.message}</span>
        </div>
      )}

      <section className="admin-form-section" aria-labelledby="project-identity">
        <div className="admin-form-section-heading">
          <span>01</span>
          <div>
            <h2 id="project-identity">Project identity</h2>
            <p>Public-facing title, address, category, and current stage.</p>
          </div>
        </div>
        <div className="admin-form-grid admin-form-grid-two">
          <Field
            field="title"
            label="Title"
            error={state.fieldErrors.title}
          >
            <input
              id="title"
              name="title"
              defaultValue={initialValues.title}
              maxLength={160}
              aria-invalid={Boolean(state.fieldErrors.title)}
              aria-describedby={describedBy("title")}
              required
            />
          </Field>
          <Field
            field="slug"
            label="Slug"
            hint="Lowercase letters, numbers, and hyphens."
            error={state.fieldErrors.slug}
          >
            <input
              id="slug"
              name="slug"
              defaultValue={initialValues.slug}
              maxLength={180}
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              aria-invalid={Boolean(state.fieldErrors.slug)}
              aria-describedby={describedBy("slug", true)}
              required
            />
          </Field>
          <Field
            field="category"
            label="Category"
            error={state.fieldErrors.category}
          >
            <input
              id="category"
              name="category"
              defaultValue={initialValues.category}
              maxLength={120}
              aria-invalid={Boolean(state.fieldErrors.category)}
              aria-describedby={describedBy("category")}
              required
            />
          </Field>
          <Field
            field="status"
            label="Project stage"
            error={state.fieldErrors.status}
          >
            <select
              id="status"
              name="status"
              defaultValue={initialValues.status}
              aria-invalid={Boolean(state.fieldErrors.status)}
              aria-describedby={describedBy("status")}
            >
              {projectStageValues.map((stage) => (
                <option value={stage} key={stage}>
                  {projectStageLabels[stage]}
                </option>
              ))}
            </select>
          </Field>
          <Field
            field="lastUpdated"
            label="Content last updated"
            error={state.fieldErrors.lastUpdated}
          >
            <input
              id="lastUpdated"
              name="lastUpdated"
              type="date"
              defaultValue={initialValues.lastUpdated}
              aria-invalid={Boolean(state.fieldErrors.lastUpdated)}
              aria-describedby={describedBy("lastUpdated")}
              required
            />
          </Field>
          <Field field="canonicalUrl" label="Canonical HTTPS URL" error={state.fieldErrors.canonicalUrl}><input id="canonicalUrl" name="canonicalUrl" type="url" maxLength={2048} defaultValue={initialValues.canonicalUrl} /></Field>
          <Field field="openGraphTitle" label="Open Graph title" error={state.fieldErrors.openGraphTitle}><input id="openGraphTitle" name="openGraphTitle" maxLength={95} defaultValue={initialValues.openGraphTitle} /></Field>
          <Field field="openGraphDescription" label="Open Graph description" error={state.fieldErrors.openGraphDescription}><textarea id="openGraphDescription" name="openGraphDescription" maxLength={300} rows={3} defaultValue={initialValues.openGraphDescription} /></Field>
          <Field field="twitterTitle" label="X / Twitter title" error={state.fieldErrors.twitterTitle}><input id="twitterTitle" name="twitterTitle" maxLength={70} defaultValue={initialValues.twitterTitle} /></Field>
          <Field field="twitterDescription" label="X / Twitter description" error={state.fieldErrors.twitterDescription}><textarea id="twitterDescription" name="twitterDescription" maxLength={200} rows={3} defaultValue={initialValues.twitterDescription} /></Field>
        </div>
      </section>

      <section className="admin-form-section" aria-labelledby="project-story">
        <div className="admin-form-section-heading">
          <span>02</span>
          <div>
            <h2 id="project-story">Project story</h2>
            <p>Required factual content used by the public project record.</p>
          </div>
        </div>
        <div className="admin-form-grid">
          <Field
            field="summary"
            label="Summary"
            hint="Maximum 500 characters."
            error={state.fieldErrors.summary}
          >
            <textarea
              id="summary"
              name="summary"
              defaultValue={initialValues.summary}
              maxLength={500}
              rows={3}
              aria-invalid={Boolean(state.fieldErrors.summary)}
              aria-describedby={describedBy("summary", true)}
              required
            />
          </Field>
          <Field
            field="overview"
            label="Overview"
            error={state.fieldErrors.overview}
          >
            <textarea
              id="overview"
              name="overview"
              defaultValue={initialValues.overview}
              maxLength={10000}
              rows={6}
              aria-invalid={Boolean(state.fieldErrors.overview)}
              aria-describedby={describedBy("overview")}
              required
            />
          </Field>
          <Field
            field="problemOrOpportunity"
            label="Problem or opportunity"
            error={state.fieldErrors.problemOrOpportunity}
          >
            <textarea
              id="problemOrOpportunity"
              name="problemOrOpportunity"
              defaultValue={initialValues.problemOrOpportunity}
              maxLength={10000}
              rows={6}
              aria-invalid={Boolean(state.fieldErrors.problemOrOpportunity)}
              aria-describedby={describedBy("problemOrOpportunity")}
              required
            />
          </Field>
          <Field
            field="proposedSolution"
            label="Proposed solution"
            error={state.fieldErrors.proposedSolution}
          >
            <textarea
              id="proposedSolution"
              name="proposedSolution"
              defaultValue={initialValues.proposedSolution}
              maxLength={10000}
              rows={6}
              aria-invalid={Boolean(state.fieldErrors.proposedSolution)}
              aria-describedby={describedBy("proposedSolution")}
              required
            />
          </Field>
          <Field
            field="naserRole"
            label="Naser's role"
            error={state.fieldErrors.naserRole}
          >
            <textarea
              id="naserRole"
              name="naserRole"
              defaultValue={initialValues.naserRole}
              maxLength={2000}
              rows={4}
              aria-invalid={Boolean(state.fieldErrors.naserRole)}
              aria-describedby={describedBy("naserRole")}
              required
            />
          </Field>
        </div>
      </section>

      <section className="admin-form-section" aria-labelledby="project-structure">
        <div className="admin-form-section-heading">
          <span>03</span>
          <div>
            <h2 id="project-structure">Structured details</h2>
            <p>Use one list item per line. Empty lists are allowed.</p>
          </div>
        </div>
        <div className="admin-form-grid">
          <Field
            field="plannedFeatures"
            label="Planned features"
            hint="One item per line."
            error={state.fieldErrors.plannedFeatures}
          >
            <textarea
              id="plannedFeatures"
              name="plannedFeatures"
              defaultValue={initialValues.plannedFeatures}
              rows={6}
              aria-invalid={Boolean(state.fieldErrors.plannedFeatures)}
              aria-describedby={describedBy("plannedFeatures", true)}
            />
          </Field>
          <Field
            field="technologyPlan"
            label="Technology plan"
            hint="One item per line."
            error={state.fieldErrors.technologyPlan}
          >
            <textarea
              id="technologyPlan"
              name="technologyPlan"
              defaultValue={initialValues.technologyPlan}
              rows={6}
              aria-invalid={Boolean(state.fieldErrors.technologyPlan)}
              aria-describedby={describedBy("technologyPlan", true)}
            />
          </Field>
          <Field
            field="currentProgress"
            label="Current progress"
            hint="One item per line."
            error={state.fieldErrors.currentProgress}
          >
            <textarea
              id="currentProgress"
              name="currentProgress"
              defaultValue={initialValues.currentProgress}
              rows={6}
              aria-invalid={Boolean(state.fieldErrors.currentProgress)}
              aria-describedby={describedBy("currentProgress", true)}
            />
          </Field>
          <Field
            field="roadmap"
            label="Roadmap"
            hint="One item per line: Phase | Planned, Active, or Complete | Description."
            error={state.fieldErrors.roadmap}
          >
            <textarea
              id="roadmap"
              name="roadmap"
              defaultValue={initialValues.roadmap}
              rows={7}
              aria-invalid={Boolean(state.fieldErrors.roadmap)}
              aria-describedby={describedBy("roadmap", true)}
            />
          </Field>
        </div>
      </section>

      <section className="admin-form-section" aria-labelledby="project-seo">
        <div className="admin-form-section-heading">
          <span>04</span>
          <div>
            <h2 id="project-seo">Search metadata</h2>
            <p>Optional metadata within the existing database limits.</p>
          </div>
        </div>
        <div className="admin-form-grid admin-form-grid-two">
          <Field
            field="seoTitle"
            label="SEO title"
            hint="Optional, maximum 70 characters."
            error={state.fieldErrors.seoTitle}
          >
            <input
              id="seoTitle"
              name="seoTitle"
              defaultValue={initialValues.seoTitle}
              maxLength={70}
              aria-invalid={Boolean(state.fieldErrors.seoTitle)}
              aria-describedby={describedBy("seoTitle", true)}
            />
          </Field>
          <Field
            field="seoDescription"
            label="SEO description"
            hint="Optional, maximum 170 characters."
            error={state.fieldErrors.seoDescription}
          >
            <textarea
              id="seoDescription"
              name="seoDescription"
              defaultValue={initialValues.seoDescription}
              maxLength={170}
              rows={3}
              aria-invalid={Boolean(state.fieldErrors.seoDescription)}
              aria-describedby={describedBy("seoDescription", true)}
            />
          </Field>
        </div>
      </section>

      <div className="admin-form-actions">
        <Link className="button button-secondary" href="/admin/projects">
          Cancel
        </Link>
        <button
          className="button button-primary"
          type="submit"
          disabled={pending}
        >
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
