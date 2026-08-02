import {
  About,
  AnnouncementBar,
  Collaboration,
  Coupons,
  Exploration,
  Footer,
  Header,
  Hero,
  Ideas,
  Newsletter,
  Projects,
  Reviews,
  TalentNetwork,
} from "@/components/home";

export default function Home() {
  return (
    <>
      <AnnouncementBar />
      <Header />
      <main id="main-content">
        <Hero />
        <Projects />
        <Exploration />
        <Ideas />
        <TalentNetwork />
        <Reviews />
        <Coupons />
        <About />
        <Collaboration />
        <Newsletter />
      </main>
      <Footer />
    </>
  );
}
