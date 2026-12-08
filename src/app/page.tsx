import { MotionConfig } from "motion/react";
import "@/components/landing/landing.css";
import { ClinicStory } from "@/components/landing/clinic-story";
import { Faq } from "@/components/landing/faq";
import { FinalCta } from "@/components/landing/final-cta";
import { Footer } from "@/components/landing/footer";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Modules } from "@/components/landing/modules";
import { LandingNav } from "@/components/landing/nav";
import { Owners } from "@/components/landing/owners";
import { Pricing } from "@/components/landing/pricing";
import { WhatsAppFloat } from "@/components/landing/whatsapp-float";
import { Steps } from "@/components/landing/steps";

export default function Landing() {
  const demo = process.env.DEMO_MODE === "true";
  return (
    <MotionConfig reducedMotion="never">
    {/* El landing maneja el movimiento reducido por su cuenta (ver bits/motion-preference.ts): fundidos sí, desplazamientos no */}
    <div className="landing min-h-dvh overflow-x-clip">
      <LandingNav />
      <main>
        <Hero />
        <HowItWorks />
        <Modules />
        <ClinicStory />
        <Owners />
        <Steps />
        <Pricing />
        <Faq />
        <FinalCta demo={demo} />
      </main>
      <Footer />
      <WhatsAppFloat />
    </div>
    </MotionConfig>
  );
}
