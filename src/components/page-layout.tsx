import type { ReactNode } from "react";

export function PageHero({
  eyebrow,
  title,
  description,
  badge,
}: {
  eyebrow: string;
  title: string;
  description: string;
  badge?: ReactNode;
}) {
  return (
    <section className="inner-hero">
      <div className="hero-grid" aria-hidden="true" />
      <div className="container-shell inner-hero-content">
        <span className="eyebrow">{eyebrow}</span>
        <div className="inner-title-row">
          <h1 className="display-title">{title}</h1>
          {badge}
        </div>
        <p>{description}</p>
      </div>
    </section>
  );
}

export function ContentSection({
  title,
  children,
  className = "",
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`detail-section ${className}`}>
      <h2>{title}</h2>
      <div>{children}</div>
    </section>
  );
}

export function BulletList({ items }: { items: readonly string[] }) {
  return (
    <ul className="detail-list">
      {items.map((item) => <li key={item}>{item}</li>)}
    </ul>
  );
}

export function ConfidentialityNotice() {
  return (
    <aside className="confidentiality-notice">
      <strong>Confidentiality notice</strong>
      <p>
        This experience is intentionally anonymized. Company names, client names,
        product identities, internal information, customer data and private metrics
        are not disclosed.
      </p>
    </aside>
  );
}
