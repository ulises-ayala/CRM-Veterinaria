"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/format";

/**
 * Carrusel con scroll-snap nativo (se desliza con el dedo, sin librería). El contenedor necesita
 * `position: relative` (para medir con offsetLeft), `overflow-x-auto` y `snap-x`; las diapositivas, `snap-start`.
 * Cuando no hay desborde (desktop, en grilla) no hace nada.
 *
 * `onSettle` avisa qué diapositiva quedó al frente cuando el usuario termina de deslizar (no cuando se movió por código).
 */
export function useSnapCarousel<T extends HTMLElement>({
  slides = ":scope > *",
  onSettle,
}: { slides?: string; onSettle?: (i: number) => void } = {}) {
  const ref = useRef<T>(null);
  const [active, setActive] = useState(0);
  const byCode = useRef(false);
  const settleRef = useRef(onSettle);
  useEffect(() => {
    settleRef.current = onSettle;
  });

  const targets = useCallback(() => {
    const el = ref.current;
    if (!el) return [];
    const pad = parseFloat(getComputedStyle(el).scrollPaddingLeft) || 0;
    const max = el.scrollWidth - el.clientWidth;
    return [...el.querySelectorAll<HTMLElement>(slides)].map((s) => Math.max(0, Math.min(max, s.offsetLeft - pad)));
  }, [slides]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const nearest = () => {
      const t = targets();
      let best = 0;
      t.forEach((left, i) => {
        if (Math.abs(left - el.scrollLeft) < Math.abs(t[best] - el.scrollLeft)) best = i;
      });
      return best;
    };
    const onScroll = () => {
      setActive(nearest());
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!byCode.current) settleRef.current?.(nearest());
        byCode.current = false;
      }, 140);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      clearTimeout(timer);
    };
  }, [targets]);

  const scrollTo = useCallback(
    (i: number) => {
      const el = ref.current;
      const left = targets()[i];
      if (!el || left === undefined || Math.abs(left - el.scrollLeft) < 2) return;
      byCode.current = true;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollTo({ left, behavior: reduced ? "auto" : "smooth" });
    },
    [targets],
  );

  return { ref, active, scrollTo };
}

/** Puntos de posición del carrusel; el activo se estira. Cada punto es un botón con área táctil de 24px. */
export function CarouselDots({
  labels,
  active,
  onSelect,
  className,
}: {
  labels: string[];
  active: number;
  onSelect: (i: number) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex justify-center gap-0.5", className)}>
      {labels.map((label, i) => (
        <button
          key={label}
          type="button"
          aria-label={label}
          aria-current={i === active ? "true" : undefined}
          onClick={() => onSelect(i)}
          className="grid h-6 min-w-6 place-items-center rounded-full"
        >
          <span
            className={cn(
              "h-1.5 rounded-full transition-[width,background-color] duration-300 ease-snap motion-reduce:transition-none",
              i === active ? "w-5 bg-night" : "w-1.5 bg-line-strong",
            )}
          />
        </button>
      ))}
    </div>
  );
}

/**
 * Clases del riel: fila deslizable a sangre (compensa el padding del Container: 20px / 40px desde sm)
 * hasta `lg`, donde vuelve a ser grilla. El que lo usa agrega las columnas de su grilla.
 */
export const RAIL =
  "relative -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:-mx-10 sm:scroll-px-10 sm:px-10 lg:mx-0 lg:grid lg:overflow-visible lg:px-0 lg:pb-0";

/** Ancho de cada diapositiva en el riel (deja asomar la siguiente). */
export const SLIDE = "w-[min(84vw,360px)] shrink-0 snap-start lg:w-auto";
