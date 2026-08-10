"use client";

import { useState } from "react";
import { changeBriefingPublicationAction } from "@/app/admin/(dashboard)/briefings/actions";

export function BriefingPublicationControl({ id, title, status, canPublish }: { id: string; title: string; status: string; canPublish: boolean }) {
  const [open, setOpen] = useState(false);
  const publishing = status !== "published";
  return <>
    <button className={publishing ? "admin-project-publish" : "admin-project-unpublish"} type="button" disabled={publishing && !canPublish} onClick={() => setOpen(true)} title={publishing && !canPublish ? "Every briefing, item, and source must be verified before publication." : undefined}>
      {publishing ? "Publish" : "Unpublish"}
    </button>
    {open && <div className="admin-confirm-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <div className="admin-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="briefing-confirm-title">
        <h2 id="briefing-confirm-title">{publishing ? "Publish briefing?" : "Unpublish briefing?"}</h2>
        <p>{publishing ? `Publish “${title}” only after every source and item has been verified.` : `Return “${title}” to a private draft?`}</p>
        <form action={changeBriefingPublicationAction}><input type="hidden" name="briefingId" value={id} /><input type="hidden" name="publicationStatus" value={publishing ? "published" : "draft"} /><button className={publishing ? "admin-project-publish" : "admin-project-unpublish"} type="submit">Confirm {publishing ? "publication" : "unpublish"}</button><button className="button button-secondary" type="button" onClick={() => setOpen(false)}>Cancel</button></form>
      </div>
    </div>}
  </>;
}
