export default function ProjectsLoading() {
  return (
    <div className="admin-loading" role="status" aria-live="polite">
      <span className="admin-loading-line admin-loading-title" />
      <span className="admin-loading-line" />
      <div className="admin-project-loading-list">
        {Array.from({ length: 4 }, (_, index) => (
          <span className="admin-project-loading-row" key={index} />
        ))}
      </div>
      <span className="sr-only">Loading projects management</span>
    </div>
  );
}
