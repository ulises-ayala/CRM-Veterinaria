"use client";

/* Inspirado en AnimatedContent de React Bits (https://reactbits.dev · MIT + Commons Clause), reescrito solo con `motion`. */
import { motion } from "motion/react";
import { useReducedMotionSafe } from "./use-reduced-motion";
import type { ReactNode } from "react";

/** Entrada al hacer scroll: opacity + desplazamiento corto. Con reduced-motion renderiza el estado final. */
export function FadeIn({
  children,
  className,
  delay = 0,
  y = 16,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  /** segundos */
  delay?: number;
  y?: number;
  as?: "div" | "li" | "p" | "section";
}) {
  const reduce = useReducedMotionSafe();
  const M = motion[as] as typeof motion.div;
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <M
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.6, delay, ease: [0.23, 1, 0.32, 1] }}
    >
      {children}
    </M>
  );
}
