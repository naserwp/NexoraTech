"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import type { ProjectPublicationValue } from "@/data/project-admin";
import { changeProjectPublicationAction } from "@/app/admin/(dashboard)/projects/actions";

function PublicationButton({
  targetStatus,
}: {
  targetStatus: ProjectPublicationValue;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      className={
        targetStatus === "published"
          ? "admin-project-publish"
          : "admin-project-unpublish"
      }
      type="submit"
      disabled={pending}
    >
      {pending
        ? "Updating…"
        : targetStatus === "published"
          ? "Publish"
          : "Unpublish"}
    </button>
  );
}

export function ProjectPublicationControl({
  projectId,
  currentStatus,
  projectTitle,
}: {
  projectId: string;
  currentStatus: string;
  projectTitle: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const targetStatus: ProjectPublicationValue =
    currentStatus === "published" ? "draft" : "published";
  const actionLabel =
    targetStatus === "published" ? "Publish" : "Unpublish";

  useEffect(() => {
    if (confirming) cancelButtonRef.current?.focus();
  }, [confirming]);

  return (
    <>
      <button
        className={
          targetStatus === "published"
            ? "admin-project-publish"
            : "admin-project-unpublish"
        }
        type="button"
        onClick={() => setConfirming(true)}
      >
        {actionLabel}
      </button>
      {confirming && (
        <div className="admin-confirm-backdrop" role="presentation">
          <section
            className="admin-confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`publication-confirm-${projectId}`}
            onKeyDown={(event) => {
              if (event.key === "Escape") setConfirming(false);
            }}
          >
            <span className="admin-page-eyebrow">Confirm status change</span>
            <h2 id={`publication-confirm-${projectId}`}>
              {actionLabel} this project?
            </h2>
            <p>
              {targetStatus === "published"
                ? `“${projectTitle}” will become visible on public project routes.`
                : `“${projectTitle}” will be removed from public project routes and returned to draft.`}
            </p>
            <form action={changeProjectPublicationAction}>
              <input type="hidden" name="projectId" value={projectId} />
              <input
                type="hidden"
                name="publicationStatus"
                value={targetStatus}
              />
              <button
                ref={cancelButtonRef}
                className="button button-secondary"
                type="button"
                onClick={() => setConfirming(false)}
              >
                Cancel
              </button>
              <PublicationButton targetStatus={targetStatus} />
            </form>
          </section>
        </div>
      )}
    </>
  );
}
