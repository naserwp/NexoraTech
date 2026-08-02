import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/page-layout";
import { SitePage } from "@/components/site-chrome";
import { briefings } from "@/data/briefings";

export const metadata: Metadata = {
  title: "Briefing Archive",
  description: "Archive foundation for source-verified NexoraTech daily business briefings.",
};

export default function BriefingArchivePage() {
  return (
    <SitePage>
      <PageHero
        eyebrow="Archive foundation"
        title="Briefing Archive"
        description="Daily briefings will be organized here after the editorial sourcing and human-verification workflow is operational."
      />
      <section className="container-shell page-content briefing-list">
        {briefings.map((briefing) => (
          <article className="briefing-card panel" key={briefing.slug}>
            <div className="entry-card-top">
              <time dateTime={briefing.date}>{briefing.date}</time>
              {briefing.isDemo && <span className="demo-badge">Demonstration</span>}
            </div>
            <h2>{briefing.title}</h2>
            <p>{briefing.introduction}</p>
            <Link className="text-link" href={`/briefing/${briefing.slug}`}>Open briefing →</Link>
          </article>
        ))}
      </section>
    </SitePage>
  );
}
