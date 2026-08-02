import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/page-layout";
import { SitePage } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Privacy information for the NexoraTech website.",
};

export default function PrivacyPolicyPage() {
  return (
    <SitePage>
      <PageHero
        eyebrow="Legal"
        title="Privacy Policy"
        description="How the current NexoraTech website handles information during this website phase."
      />
      <section className="container-shell page-content legal-copy">
        <p><strong>Last updated:</strong> August 3, 2026</p>
        <h2>Current data collection</h2>
        <p>
          This website currently presents static content and does not provide account
          registration, a database-backed contact form or newsletter subscription.
          If you contact NexoraTech by email, your email provider and the receiving
          email service process that message under their own terms.
        </p>
        <h2>Sensitive information</h2>
        <p>
          Do not send passwords, API keys, payment credentials, customer records or
          confidential employer/client information through website links.
        </p>
        <h2>External links</h2>
        <p>
          A source or reference link may lead to another website. NexoraTech does not
          control the privacy practices of external websites.
        </p>
        <h2>Future changes</h2>
        <p>
          This policy must be reviewed before analytics, forms, authentication,
          databases, automated briefings or other data-processing features are enabled.
        </p>
        <h2>Contact</h2>
        <p>Questions about this policy can be sent through the <Link className="source-link" href="/contact">contact page</Link>.</p>
      </section>
    </SitePage>
  );
}
