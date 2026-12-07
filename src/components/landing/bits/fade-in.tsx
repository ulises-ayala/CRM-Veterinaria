"use client";

/* Inspirado en AnimatedContent de React Bits (https://reactbits.dev · MIT + Commons Clause), reescrito solo con `motion`. */
import { motion } from "motion/react";
import { travel, useMotionPreference } from "./motion-preference";
import type { ReactNode } from "react";

/**
 * Entrada al hacer scroll: opacidad + desplazamiento corto.
 * Con movimiento reducido el contenido ya está ahí (sin animación de entrada): se lee aunque se llegue rápido o sin scroll.
 */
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
  const pref = useMotionPreference();
  if (pref === "reduced") {
    const Tag = as;
    return <Tag className={className}>{children}</Tag>;
  }
  const M = motion[as] as typeof motion.div;
  return (
    <M
      className={className}
      initial={{ opacity: 0, y: travel(pref, y) }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 0.6, delay, ease: [0.23, 1, 0.32, 1] }}
    >
      {children}
    </M>
  );
}
