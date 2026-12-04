"use client";

import { useReducedMotionSafe } from "./use-reduced-motion";
import BlurText from "./blur-text";

/** Texto de título con entrada BlurText (palabra por palabra). Con reduced-motion, texto plano. */
export function BlurTitle({ text, className }: { text: string; className?: string }) {
  const reduce = useReducedMotionSafe();
  if (reduce) return <>{text}</>;
  return <BlurText text={text} delay={60} stepDuration={0.3} blur={8} distance={18} className={className ?? ""} />;
}
