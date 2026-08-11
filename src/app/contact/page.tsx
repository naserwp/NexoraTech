import type { Metadata } from "next";
import { PageHero } from "@/components/page-layout";
import { SitePage } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: "Contact",
  description: "Start a conversation with NexoraTech about a practical product, technology or automation idea.",
};

export default function ContactPage() {
  return (
    <SitePage>
      <PageHero
        eyebrow="Start a conversation"
        title="Contact NexoraTech"
        description="Share a practical product idea, technology challenge or collaboration question with Naser Hossain."
      />
      <section className="container-shell page-content">
        <p className="page-intro">
          Direct contact support is being updated. Please check back soon and do
          not send passwords, API keys, customer records or private company data.
        </p>
        <div className="contact-options">
          <article className="contact-option panel">
            <h2>Discuss an idea or project</h2>
            <p>
              Briefly describe the problem, intended audience and current stage.
              Do not include passwords, API keys, customer records or private company data.
            </p>
            <p>Direct email support is being updated. Please check back soon.</p>
          </article>
          <article className="contact-option panel">
            <h2>Professional collaboration</h2>
            <p>
              Introduce your role, area of expertise and the kind of future collaboration
              you would like to discuss.
            </p>
            <p>Collaboration inquiries will reopen when the contact method is ready.</p>
          </article>
        </div>
      </section>
    </SitePage>
  );
}
