import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminPlaceholderSections } from "@/data/admin";

type PlaceholderPageProps = {
  params: Promise<{ section: string }>;
};

export async function generateMetadata({
  params,
}: PlaceholderPageProps): Promise<Metadata> {
  const { section } = await params;
  const item = adminPlaceholderSections.find(
    (entry) => entry.href === `/admin/${section}`,
  );

  return { title: item?.label ?? "Administration" };
}

export default async function AdminPlaceholderPage({
  params,
}: PlaceholderPageProps) {
  const { section } = await params;
  const item = adminPlaceholderSections.find(
    (entry) => entry.href === `/admin/${section}`,
  );

  if (!item) notFound();

  return (
    <>
      <header className="admin-page-heading">
        <div>
          <span className="admin-page-eyebrow">Protected section</span>
          <h1>{item.label}</h1>
          <p>{item.description}</p>
        </div>
      </header>
      <section className="admin-placeholder-panel">
        <span className="admin-placeholder-icon" aria-hidden="true">
          {item.shortLabel}
        </span>
        <div>
          <span className="admin-coming-next">Coming next</span>
          <h2>{item.label} management</h2>
          <p>
            This protected route is ready for the next Phase 3C milestone.
            No create, edit, delete, upload, or bulk actions are enabled yet.
          </p>
        </div>
      </section>
    </>
  );
}
