export default function ExperienceLoading() {
  return <><div className="admin-loading-line" /><div className="admin-project-loading-list" aria-label="Loading experience entries">{[0, 1, 2].map((item) => <div className="admin-project-loading-row" key={item} />)}</div></>;
}
