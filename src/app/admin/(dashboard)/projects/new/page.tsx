import type { Metadata } from "next";
import { ProjectForm } from "@/components/admin/project-form";
import { emptyProjectFormValues } from "@/data/project-admin";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";
import { createProjectAction } from "../actions";

export const metadata: Metadata = { title: "Create Project" };

export default async function CreateProjectPage() {
  await requireApprovedAdmin();

  return (
    <>
      <header className="admin-page-heading">
        <div>
          <span className="admin-page-eyebrow">Projects CMS</span>
          <h1>Create project</h1>
          <p>
            New projects are saved as private drafts. Publishing requires a
            separate confirmed action.
          </p>
        </div>
      </header>
      <ProjectForm
        action={createProjectAction}
        initialValues={{
          ...emptyProjectFormValues,
          lastUpdated: new Date().toISOString().slice(0, 10),
        }}
        submitLabel="Create draft"
      />
      <section className="admin-form-section admin-media-section" aria-labelledby="new-project-media">
        <div className="admin-form-section-heading">
          <span>05</span>
          <div>
            <h2 id="new-project-media">Project media</h2>
            <p>
              Save the private draft first. Secure image upload becomes
              available on the project edit screen.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
