import Link from "next/link";
import { navigation } from "@/data/content";
import { Brand } from "./brand";
import { MobileMenu } from "./interactive";

export function AnnouncementBar() {
  return (
    <div className="announcement">
      <span>Exploring practical ideas in AI, automation, business and digital products.</span>
      <Link href="/briefing">Read the Daily Briefing →</Link>
    </div>
  );
}

export function SiteHeader() {
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <div className="container-shell header-inner">
          <Link href="/" className="brand-link" aria-label="NexoraTech home">
            <Brand />
          </Link>
          <nav className="desktop-nav" aria-label="Primary navigation">
            {navigation.map((item) => (
              <Link key={item.href} href={item.href}>{item.label}</Link>
            ))}
          </nav>
          <Link className="button button-orange header-cta" href="/contact">
            Start a Conversation
          </Link>
          <MobileMenu />
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="container-shell">
        <div className="footer-grid">
          <div className="footer-brand">
            <Brand />
            <p>A personal technology and innovation platform by Naser Hossain.</p>
            <span>Based in Bangladesh. Building for a global audience.</span>
          </div>
          <div>
            <h2>Explore</h2>
            <Link href="/projects">Projects &amp; Ideas</Link>
            <Link href="/experience">Industry Experience</Link>
            <Link href="/briefing">Daily Briefing</Link>
          </div>
          <div>
            <h2>Connect</h2>
            <Link href="/about">About</Link>
            <Link href="/contact">Contact</Link>
          </div>
          <div>
            <h2>Legal</h2>
            <Link href="/privacy-policy">Privacy Policy</Link>
            <Link href="/terms">Terms</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 NexoraTech. All rights reserved.</span>
          <Link href="/">Return home ↑</Link>
        </div>
      </div>
    </footer>
  );
}

export function SitePage({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AnnouncementBar />
      <SiteHeader />
      <main id="main-content">{children}</main>
      <SiteFooter />
    </>
  );
}
