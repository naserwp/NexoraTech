"use client";

export default function AdminDashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="admin-error-panel" role="alert">
      <span className="admin-page-eyebrow">Safe error state</span>
      <h1>Dashboard unavailable</h1>
      <p>
        The protected workspace could not be loaded. No private error details
        have been displayed.
      </p>
      <button className="button button-secondary" type="button" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
