"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, type RefObject } from "react";

/*
 * Política de movimiento del landing.
 *
 * "reduced" (prefers-reduced-motion: reduce) NO significa "sin animación": significa sin movimiento grande.
 * En modo reduced se mantienen fundidos de opacidad, ciclos de contenido (palabras que rotan, pasos de la
 * historia, mensajes que aparecen), rellenos de progreso, cambios de color/estado y escritura.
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

function subscribeVisibility(cb: () => void) {
  document.addEventListener("visibilitychange", cb);
  return () => document.removeEventListener("visibilitychange", cb);
}

/**
 * Controla animaciones que se repiten: corre solo si el bloque está en pantalla, la pestaña visible y
 * el usuario no está con el mouse encima ni navegando por teclado dentro (así nada se mueve mientras lee o interactúa).
 */
export function usePlayback(ref: RefObject<Element | null>, opts: { pauseOnInteract?: boolean; threshold?: number } = {}) {
  const { pauseOnInteract = true, threshold = 0.3 } = opts;
  const [inView, setInView] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const visible = useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === "visible",
    () => true,
  );

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold]);

  const bind = {
    onPointerEnter: useCallback((e: React.PointerEvent) => { if (e.pointerType === "mouse") setHover(true); }, []),
    onPointerLeave: useCallback(() => setHover(false), []),
    onFocus: useCallback((e: React.FocusEvent) => { if (e.target.matches(":focus-visible")) setFocus(true); }, []),
    onBlur: useCallback(() => setFocus(false), []),
  };

  return { playing: inView && visible && !(pauseOnInteract && (hover || focus)), inView, bind: pauseOnInteract ? bind : {} };
}

/**
 * Reloj de una microanimación: sube de 0 a `total` ms cuando `active` pasa a true (o cambia `runKey`).
 * Antes de correr y al terminar queda en `total` = estado final, así el contenido siempre se lee completo.
 */
/** `reset`: el paso todavía no llegó; muestra su estado inicial (t = 0) en vez del final. */
export function useElapsed(active: boolean, runKey: number, total: number, reset = false) {
  const [t, setT] = useState(total);
  useEffect(() => {
    if (reset) setT(0);
  }, [reset]);
  useEffect(() => {
    if (!active) return;
    const start = performance.now();
    const tick = () => {
      const e = Math.min(total, performance.now() - start);
      setT(e);
      if (e >= total) clearInterval(id);
    };
    const id = setInterval(tick, 40);
    tick();
    return () => clearInterval(id);
  }, [active, runKey, total]);
  return reset ? 0 : t;
}
