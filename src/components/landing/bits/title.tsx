"use client";

import { motion } from "motion/react";
import { useMotionPreference } from "./motion-preference";
import BlurText from "./blur-text";

/** Título con entrada BlurText (palabra por palabra). Con movimiento reducido: fundido de opacidad simple. */
export function BlurTitle({ text, className }: { text: string; className?: string }) {
  const pref = useMotionPreference();
  if (pref === "reduced") {
    return (
      <motion.span
        className={className}
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, margin: "0px 0px -10% 0px" }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        {text}
      </motion.span>
    );
  }
  return <BlurText text={text} delay={60} stepDuration={0.3} blur={8} distance={18} className={className ?? ""} />;
}
