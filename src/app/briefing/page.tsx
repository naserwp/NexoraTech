import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/page-layout";
import { SitePage } from "@/components/site-chrome";
import { briefings, briefingCategories } from "@/data/briefings";

export const metadata: Metadata = {
  title: "Daily Business Briefing",
  description: "A source-first briefing foundation for verified business, finance, marketing and technology context.",
};

export default function BriefingPage() {
  const demo = briefings[0];
  return (
    <SitePage>
      <PageHero
        eyebrow="Daily source-first context"
        title="Daily Business Briefing"
        description="A future daily publication covering business, finance, AI, technology and practical opportunities—with human source verification required before publishing."
        badge={<span className="demo-badge">Foundation</span>}
      />
      <section className="container-shell page-content">
        <aside className="verification-notice">
          <strong>Publication standard</strong>
          <p>
            AI-assisted briefings will require a working source URL, publication
            date, event date and human verification before publication. No
            current news is fetched or automatically published in this phase.
          </p>
        </aside>
        <div className="exploration-grid" style={{ marginTop: 32 }}>
          {briefingCategories.map((category, index) => (
            <article className="exploration-card panel" key={category}>
              <span className="area-symbol" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <h2 className="card-title">{category}</h2>
              <p>Prepared for future source-verified briefing entries.</p>
            </article>
          ))}
        </div>
        <div className="briefing-list" style={{ marginTop: 42 }}>
          <article className="briefing-card panel">
            <div className="entry-card-top">
              <span className="entry-category">Sample format</span>
              <span className="demo-badge">Demo — not current news</span>
            </div>
            <h2>{demo.title}</h2>
            <p>{demo.introduction}</p>
            <Link className="text-link" href={`/briefing/${demo.slug}`}>Open demonstration briefing →</Link>
          </article>
        </div>
        <Link className="button button-secondary" href="/briefing/archive" style={{ marginTop: 28 }}>
          View briefing archive foundation
        </Link>
      </section>
    </SitePage>
  );
}
