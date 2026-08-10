const futureCapabilities = [
  {
    label: "Source collection",
    state: "Backend required",
    detail: "No approved source registry, collection scheduler, fetch safety layer, or duplicate-content service exists yet.",
  },
  {
    label: "AI draft generation",
    state: "Disabled",
    detail: "The secured API foundation exists, but live OpenRouter execution and credit use are not enabled in Phase 5A.",
  },
  {
    label: "Featured image",
    state: "Schema required",
    detail: "Briefings do not yet have an approved media relationship, alt-text workflow, or image-generation boundary.",
  },
  {
    label: "SEO and social metadata",
    state: "Partially supported",
    detail: "SEO title, description, and slug exist. Canonical, Open Graph, X/Twitter, reading time, and structured-data fields remain deferred.",
  },
  {
    label: "Scheduling and auto-publication",
    state: "Disabled",
    detail: "Scheduling columns exist, but no reviewed scheduler or complete automated quality-gate service exists.",
  },
  {
    label: "Notifications",
    state: "Backend required",
    detail: "No consented channel preferences, delivery ledger, unsubscribe workflow, or sender integration exists.",
  },
  {
    label: "Personalization",
    state: "Consent model required",
    detail: "No NexoraTech-only activity consent, preference store, reset control, or authorized profile-sync contract exists.",
  },
] as const;

export function BriefingAutomationReadiness() {
  return (
    <section className="admin-automation-readiness" aria-labelledby="automation-readiness-heading">
      <div className="admin-section-heading">
        <div>
          <h2 id="automation-readiness-heading">Automation readiness</h2>
          <p>Future capabilities are visible without implying that unavailable systems are active.</p>
        </div>
      </div>
      <div className="admin-readiness-grid">
        {futureCapabilities.map((capability) => (
          <article key={capability.label}>
            <div><h3>{capability.label}</h3><span>{capability.state}</span></div>
            <p>{capability.detail}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
