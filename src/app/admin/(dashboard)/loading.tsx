export default function AdminDashboardLoading() {
  return (
    <div className="admin-loading" role="status" aria-live="polite">
      <span className="admin-loading-line admin-loading-title" />
      <span className="admin-loading-line" />
      <div className="admin-loading-grid">
        {Array.from({ length: 6 }, (_, index) => (
          <span className="admin-loading-card" key={index} />
        ))}
      </div>
      <span className="sr-only">Loading administration dashboard</span>
    </div>
  );
}
