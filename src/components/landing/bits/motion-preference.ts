"use client";

import { useSyncExternalStore } from "react";

/*
 * Política de movimiento del landing.
 *
 * "reduced" (prefers-reduced-motion: reduce) NO significa "sin animación": significa sin movimiento grande.
 * En modo reduced se mantienen fundidos de opacidad, ciclos de contenido (palabras que rotan),
 * cambios de color/estado.
 * Se eliminan desplazamientos grandes (> ~8px), escalas, parallax y barridos de blur, y las entradas
 * al hacer scroll: el contenido ya está en su lugar.
 */
export type MotionPreference = "full" | "reduced";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribeMotion(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** Servidor e hidratación arrancan en "full"; el cliente corrige enseguida. */
export function useMotionPreference(): MotionPreference {
  const reduce = useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
  return reduce ? "reduced" : "full";
}

/** Desplazamiento de entrada: completo en "full", casi nulo (solo fundido) en "reduced". */
export function travel(pref: MotionPreference, px: number) {
  return pref === "reduced" ? 0 : px;
}
