import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectForm } from "@/components/admin/project-form";
import { ProjectMediaUploader } from "@/components/admin/project-media-uploader";
import { MediaRelationsManager } from "@/components/admin/media-relations-manager";
import { getContentMediaManager } from "@/lib/admin/media";
import { getAdminProject, projectRecordToFormValues } from "@/lib/admin/projects";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";
import { getAdminProjectMedia } from "@/lib/project-media/server";
import { updateProjectAction } from "../../actions";

type EditProjectPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ updated?: string; audit?: string }>;
};

export const metadata: Metadata = { title: "Edit Project" };

export default async function EditProjectPage({
  params,
  searchParams,
}: EditProjectPageProps) {
  const authorization = await requireApprovedAdmin();
  const { id } = await params;
  const project = await getAdminProject(id);
  if (!project) notFound();
  const media = await getAdminProjectMedia(authorization.supabase, project.id);
  const relationships = await getContentMediaManager("project", project.id);

  const feedback = await searchParams;
  const updateAction = updateProjectAction.bind(null, project.id);

  return (
    <>
      <header className="admin-page-heading">
        <div>
          <span className="admin-page-eyebrow">Projects CMS</span>
          <h1>Edit project</h1>
          <p>
            Editing content does not change publication status. Use the
            confirmed control on the projects list to publish or unpublish.
          </p>
        </div>
      </header>
      {feedback.updated === "1" && (
        <div className="admin-feedback admin-feedback-success" role="status">
          <strong>Project updated</strong>
          <span>The project record was saved successfully.</span>
        </div>
      )}
      {feedback.audit === "warning" && (
        <div className="admin-feedback admin-feedback-warning" role="status">
          <strong>Project saved with an audit warning</strong>
          <span>The content changed, but its audit entry could not be recorded.</span>
        </div>
      )}
      <ProjectMediaUploader projectId={project.id} initialMedia={media} />
      <MediaRelationsManager kind="project" contentId={project.id} {...relationships} />
      <ProjectForm
        action={updateAction}
        initialValues={projectRecordToFormValues(project)}
        submitLabel="Save changes"
      />
    </>
  );
}
