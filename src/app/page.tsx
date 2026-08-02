import {
  AboutPreview,
  BriefingPreview,
  Collaboration,
  Exploration,
  Hero,
  OwnedProjects,
  ProfessionalExperience,
} from "@/components/home";
import { AnnouncementBar, SiteFooter, SiteHeader } from "@/components/site-chrome";

export default function Home() {
  return (
    <>
      <AnnouncementBar />
      <SiteHeader />
      <main id="main-content">
        <Hero />
        <OwnedProjects />
        <ProfessionalExperience />
        <Exploration />
        <BriefingPreview />
        <AboutPreview />
        <Collaboration />
      </main>
      <SiteFooter />
    </>
  );
}
