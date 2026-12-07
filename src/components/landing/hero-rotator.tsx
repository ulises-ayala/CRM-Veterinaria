"use client";

import { useEffect, useState } from "react";
import RotatingText from "./bits/rotating-text";
import { useMotionPreference } from "./bits/motion-preference";

const WORDS = ["vacuna", "desparasitación", "revisión"];

/** Palabra que rota en el titular (toma el color del titular: la segunda parte, en gris). Movimiento completo: deslizan las letras. Reducido: fundido cruzado sin desplazamiento. */
export function HeroRotator() {
  const pref = useMotionPreference();
  const [i, setI] = useState(0);

  useEffect(() => {
    if (pref !== "reduced") return;
    const id = setInterval(() => setI((n) => (n + 1) % WORDS.length), 2600);
    return () => clearInterval(id);
  }, [pref]);

  if (pref === "reduced") {
    return (
      <span className="inline-grid">
        {/* Todas las palabras ocupan la misma celda: el ancho no cambia y solo se funde la visible */}
        {WORDS.map((w, n) => (
          <span
            key={w}
            aria-hidden={n !== i}
            className="col-start-1 row-start-1 transition-opacity duration-500 ease-out"
            style={{ opacity: n === i ? 1 : 0 }}
          >
            {w}
          </span>
        ))}
      </span>
    );
  }
  return (
    <RotatingText
      texts={WORDS}
      effect="slide"
      rotationInterval={2600}
      staggerDuration={0.02}
      splitBy="characters"
      mainClassName=""
      splitLevelClassName="overflow-hidden pb-[0.12em] -mb-[0.12em]"
    />
  );
}
