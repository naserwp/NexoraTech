const futureCapabilities = [
  {
    label: "Source collection",
    state: "Backend required",
    detail: "No approved source registry, collection scheduler, fetch safety layer, or duplicate-content service exists yet.",
  },
  {
    label: "AI draft generation",
    state: "Disabled",
    detail: "The secured API foundation exists, but live OpenRouter execution and credit use remain disabled.",
  },
  {
    label: "Featured image",
    state: "Editorial support ready",
    detail: "An administrator may select an existing published media asset and must provide alt text. Upload and image generation are not enabled here.",
  },
  {
    label: "SEO and social metadata",
    state: "Editorial support ready",
    detail: "Canonical, Open Graph, X/Twitter, reading-time and structured-data fields are available for human-reviewed drafts.",
  },
  {
    label: "Scheduling and auto-publication",
    state: "Disabled",
    detail: "Scheduling columns exist, but no reviewed scheduler or complete automated quality-gate service exists.",
  },
  {
    label: "Notifications",
    state: "Contracts ready · delivery disabled",
    detail: "Opt-in preferences and an idempotent read-only delivery ledger exist. No sender or delivery worker is enabled.",
  },
  {
    label: "Personalization",
    state: "Consent contracts ready · disabled",
    detail: "NexoraTech-only consent and reset contracts exist. Activity collection and automatic personalization remain off.",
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
