import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/page-layout";
import { SitePage } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: "Terms",
  description: "Terms for using the NexoraTech website and its informational content.",
};

export default function TermsPage() {
  return (
    <SitePage>
      <PageHero
        eyebrow="Legal"
        title="Website Terms"
        description="Basic terms for the informational NexoraTech website."
      />
      <section className="container-shell page-content legal-copy">
        <p><strong>Last updated:</strong> August 3, 2026</p>
        <h2>Informational purpose</h2>
        <p>
          NexoraTech content is provided for general information, project documentation
          and professional presentation. It is not legal, financial, accounting or
          investment advice.
        </p>
        <h2>Project status</h2>
        <p>
          Idea, Research, Planning, In Development and Prototype labels describe
          unfinished NexoraTech concepts. They are not promises of availability,
          release dates or commercial performance.
        </p>
        <h2>Professional experience</h2>
        <p>
          Industry-experience pages are intentionally anonymized. They do not claim
          ownership of employers, clients, their products or their intellectual property.
        </p>
        <h2>Briefing content</h2>
        <p>
          Demonstration briefings are interface samples and are not current reporting.
          Future briefings must be source-verified before publication.
        </p>
        <h2>External resources</h2>
        <p>
          External links are provided for reference. Their availability, accuracy and
          terms are controlled by their respective publishers.
        </p>
        <h2>Contact</h2>
        <p>Questions about these terms can be sent through the <Link className="source-link" href="/contact">contact page</Link>.</p>
      </section>
    </SitePage>
  );
}
