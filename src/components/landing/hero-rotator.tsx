"use client";

import RotatingText from "./bits/rotating-text";
import { useReducedMotionSafe } from "./bits/use-reduced-motion";

const WORDS = ["vacuna", "desparasitación", "revisión"];

/** Palabra que rota en el titular. Con prefers-reduced-motion queda fija en la primera. */
export function HeroRotator() {
  const reduce = useReducedMotionSafe();
  if (reduce) return <span className="block text-brand-700">{WORDS[0]}</span>;
  return (
    <RotatingText
      texts={WORDS}
      effect="slide"
      rotationInterval={2600}
      staggerDuration={0.02}
      splitBy="characters"
      mainClassName="text-brand-700"
      splitLevelClassName="overflow-hidden pb-[0.12em] -mb-[0.12em]"
    />
  );
}
