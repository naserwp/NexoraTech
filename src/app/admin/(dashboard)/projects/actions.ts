"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type {
  ProjectActionState,
  ProjectPublicationValue,
} from "@/data/project-admin";
import {
  getAdminProject,
  isProjectIdentifier,
  validateProjectForm,
} from "@/lib/admin/projects";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function safeDatabaseError(code?: string): ProjectActionState {
  return {
    status: "error",
    message:
      code === "23505"
        ? "A project with that slug already exists."
        : "The project could not be saved safely. Please try again.",
    fieldErrors: code === "23505" ? { slug: "Choose a unique slug." } : {},
  };
}

function revalidateProjectRoutes(slug: string, previousSlug?: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/projects");
  revalidatePath("/projects");
  revalidatePath(`/projects/${slug}`);
  if (previousSlug && previousSlug !== slug) {
    revalidatePath(`/projects/${previousSlug}`);
  }
}

async function recordProjectAudit(input: {
  actorId: string;
  action: string;
  recordId: string;
  previous?: Record<string, string | null>;
  next?: Record<string, string | null>;
}) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return false;

  const { error } = await supabase.from("audit_logs").insert({
    actor_id: input.actorId,
    action: input.action,
    table_name: "projects",
    record_id: input.recordId,
    old_data: input.previous ?? null,
    new_data: input.next ?? null,
  });

  return !error;
}

export async function createProjectAction(
  _previousState: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const { user } = await requireApprovedAdmin();
  const validation = validateProjectForm(formData);
  if (!validation.ok) return validation.state;

  const supabase = await createServerSupabaseClient();
  if (!supabase) return safeDatabaseError();

  const { data, error } = await supabase
    .from("projects")
    .insert({
      ...validation.payload,
      publication_status: "draft",
      published_at: null,
      scheduled_at: null,
      created_by: user.id,
      updated_by: user.id,
    })
    .select("id, title, slug, publication_status")
    .single();

  if (error || !data) return safeDatabaseError(error?.code);

  const auditRecorded = await recordProjectAudit({
    actorId: user.id,
    action: "project.create",
    recordId: data.id,
    next: {
      title: data.title,
      slug: data.slug,
      publication_status: data.publication_status,
    },
  });

  revalidateProjectRoutes(data.slug);
  redirect(
    `/admin/projects?created=1${auditRecorded ? "" : "&audit=warning"}`,
  );
}

export async function updateProjectAction(
  projectId: string,
  _previousState: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  if (!isProjectIdentifier(projectId)) return safeDatabaseError();
  const { user } = await requireApprovedAdmin();
  const validation = validateProjectForm(formData);
  if (!validation.ok) return validation.state;

  const previous = await getAdminProject(projectId);
  if (!previous) return safeDatabaseError();

  const supabase = await createServerSupabaseClient();
  if (!supabase) return safeDatabaseError();

  const { data, error } = await supabase
    .from("projects")
    .update({
      ...validation.payload,
      updated_by: user.id,
    })
    .eq("id", projectId)
    .select("id, title, slug, publication_status")
    .single();

  if (error || !data) return safeDatabaseError(error?.code);

  const auditRecorded = await recordProjectAudit({
    actorId: user.id,
    action: "project.update",
    recordId: data.id,
    previous: {
      title: previous.title,
      slug: previous.slug,
      publication_status: previous.publicationStatus,
    },
    next: {
      title: data.title,
      slug: data.slug,
      publication_status: data.publication_status,
    },
  });

  revalidateProjectRoutes(data.slug, previous.slug);
  redirect(
    `/admin/projects/${data.id}/edit?updated=1${
      auditRecorded ? "" : "&audit=warning"
    }`,
  );
}

export async function changeProjectPublicationAction(formData: FormData) {
  const projectId = formData.get("projectId");
  const requestedStatus = formData.get("publicationStatus");
  if (
    typeof projectId !== "string" ||
    !isProjectIdentifier(projectId) ||
    !["draft", "published"].includes(String(requestedStatus))
  ) {
    redirect("/admin/projects?changed=invalid");
  }

  const publicationStatus = requestedStatus as ProjectPublicationValue;
  const { user } = await requireApprovedAdmin();
  const previous = await getAdminProject(projectId);
  if (!previous) redirect("/admin/projects?changed=missing");

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/admin/projects?changed=error");

  const { data, error } = await supabase
    .from("projects")
    .update({
      publication_status: publicationStatus,
      published_at:
        publicationStatus === "published" ? new Date().toISOString() : null,
      scheduled_at: null,
      updated_by: user.id,
    })
    .eq("id", projectId)
    .select("id, title, slug, publication_status")
    .single();

  if (error || !data) redirect("/admin/projects?changed=error");

  const auditRecorded = await recordProjectAudit({
    actorId: user.id,
    action:
      publicationStatus === "published"
        ? "project.publish"
        : "project.unpublish",
    recordId: data.id,
    previous: {
      title: previous.title,
      slug: previous.slug,
      publication_status: previous.publicationStatus,
    },
    next: {
      title: data.title,
      slug: data.slug,
      publication_status: data.publication_status,
    },
  });

  revalidateProjectRoutes(data.slug);
  redirect(
    `/admin/projects?changed=${publicationStatus}${
      auditRecorded ? "" : "&audit=warning"
    }`,
  );
}
