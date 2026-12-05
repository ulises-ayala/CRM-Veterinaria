"use client";

import * as React from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { cn } from "@/lib/format";

const EASE = [0.23, 1, 0.32, 1] as const;

/** Barra que crece desde la izquierda al entrar en pantalla (con movimiento reducido: solo aparece). */
export function BarFill({ ratio, className, delay = 0, style }: { ratio: number; className?: string; delay?: number; style?: React.CSSProperties }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -6% 0px" });
  const reduce = useReducedMotion();
  const w = `${Math.min(Math.max(ratio, 0), 1) * 100}%`;
  return (
    <div ref={ref} className="h-full w-full">
      <motion.div
        className={cn("h-full origin-left", className)}
        style={{ width: w, ...style }}
        initial={reduce ? { opacity: 0 } : { scaleX: 0, opacity: 0.4 }}
        animate={inView ? (reduce ? { opacity: 1 } : { scaleX: 1, opacity: 1 }) : undefined}
        transition={{ duration: reduce ? 0.3 : 0.7, delay: reduce ? 0 : delay, ease: EASE }}
      />
    </div>
  );
}

/** Revela un bloque de izquierda a derecha (barra apilada). Con movimiento reducido: fundido. */
export function RevealClip({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -6% 0px" });
  const reduce = useReducedMotion();
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={reduce ? { opacity: 0 } : { clipPath: "inset(0 100% 0 0 round 999px)" }}
      animate={inView ? (reduce ? { opacity: 1 } : { clipPath: "inset(0 0% 0 0 round 999px)" }) : undefined}
      transition={{ duration: reduce ? 0.3 : 0.9, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}
