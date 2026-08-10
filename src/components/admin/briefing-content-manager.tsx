import { addBriefingItemAction, addBriefingSourceAction, changeBriefingVerificationAction, removeBriefingChildAction } from "@/app/admin/(dashboard)/briefings/actions";

export function BriefingContentManager({ briefingId, items }: { briefingId: string; items: readonly { id: string; headline: string }[] }) {
  return <section className="admin-briefing-content-manager" aria-labelledby="content-manager-heading">
    <div className="admin-section-heading"><div><h2 id="content-manager-heading">Structured content management</h2><p>All additions start unverified. Publication remains blocked until every item and source is reviewed.</p></div></div>
    <div className="admin-form-grid admin-form-grid-two">
      <form className="admin-form-section" action={addBriefingItemAction}>
        <input type="hidden" name="briefingId" value={briefingId} />
        <h3>Add briefing item</h3>
        <label>Category<input name="category" required maxLength={120} /></label>
        <label>Headline<input name="headline" required maxLength={240} /></label>
        <label>Summary<textarea name="summary" required maxLength={10000} rows={4} /></label>
        <label>Why it matters<textarea name="whyItMatters" required maxLength={10000} rows={4} /></label>
        <label>Actionable takeaway<textarea name="actionableTakeaway" maxLength={5000} rows={3} /></label>
        <label>Reviewer notes<textarea name="reviewerNotes" maxLength={5000} rows={3} /></label>
        <label>Position<input name="position" type="number" min={0} defaultValue={items.length} /></label>
        <button className="button button-secondary" type="submit">Add unverified item</button>
      </form>
      <form className="admin-form-section" action={addBriefingSourceAction}>
        <input type="hidden" name="briefingId" value={briefingId} />
        <h3>Add source</h3>
        <label>Briefing item<select name="itemId" required defaultValue=""><option value="" disabled>Select an item</option>{items.map((item) => <option key={item.id} value={item.id}>{item.headline}</option>)}</select></label>
        <label>Source name<input name="sourceName" required maxLength={200} /></label>
        <label>Canonical HTTPS URL<input name="sourceUrl" required type="url" maxLength={2048} /></label>
        <div className="admin-form-grid admin-form-grid-two"><label>Publication date<input name="publicationDate" required type="date" /></label><label>Event date<input name="eventDate" required type="date" /></label></div>
        <label>Reviewer notes<textarea name="reviewerNotes" maxLength={5000} rows={3} /></label>
        <label>Position<input name="position" type="number" min={0} defaultValue={0} /></label>
        <button className="button button-secondary" type="submit" disabled={items.length === 0}>Add unverified source</button>
      </form>
    </div>
  </section>;
}

export function BriefingChildControls({ briefingId, recordId, kind, status }: { briefingId: string; recordId: string; kind: "item" | "source"; status: string }) {
  return <div className="admin-child-controls">
    <form action={changeBriefingVerificationAction}><input type="hidden" name="briefingId" value={briefingId} /><input type="hidden" name="recordId" value={recordId} /><input type="hidden" name="kind" value={kind} /><select name="verificationStatus" defaultValue={status} aria-label={`${kind} verification`}><option value="unverified">Unverified</option><option value="pending">Pending</option><option value="verified">Verified</option><option value="rejected">Rejected</option></select><button className="button button-secondary" type="submit">Update</button></form>
    <form action={removeBriefingChildAction}><input type="hidden" name="briefingId" value={briefingId} /><input type="hidden" name="recordId" value={recordId} /><input type="hidden" name="kind" value={kind} /><button className="button button-secondary" type="submit">Remove</button></form>
  </div>;
}
