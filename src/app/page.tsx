import type { Metadata } from "next";
import { MotionConfig } from "motion/react";
import "@/components/landing/landing.css";
import { Audiences } from "@/components/landing/audiences";
import { Faq } from "@/components/landing/faq";
import { FinalCta } from "@/components/landing/final-cta";
import { Footer } from "@/components/landing/footer";
import { Hero } from "@/components/landing/hero";
import { Modules } from "@/components/landing/modules";
import { LandingNav } from "@/components/landing/nav";
import { Pricing } from "@/components/landing/pricing";
import { WhatsAppFloat } from "@/components/landing/whatsapp-float";
import { Steps } from "@/components/landing/steps";
import { linkPreview } from "@/lib/link-preview";

export const metadata: Metadata = linkPreview;

export default function Landing() {
  const demo = process.env.DEMO_MODE === "true";
  return (
    <MotionConfig reducedMotion="never">
    {/* El landing maneja el movimiento reducido por su cuenta (ver bits/motion-preference.ts): fundidos sí, desplazamientos no */}
    <div className="landing min-h-dvh overflow-x-clip">
      <LandingNav />
      <main>
        <Hero />
        <Modules />
        <Audiences />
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
