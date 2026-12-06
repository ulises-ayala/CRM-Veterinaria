"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

/**
 * Refresca los datos de la pantalla cada `ms` mientras la pestaña está visible (sin websockets).
 * Al volver a la pestaña refresca de inmediato. Devuelve el instante del último refresco.
 */
export function useAutoRefresh(ms = 10_000) {
  const router = useRouter();
  const [stamp, setStamp] = React.useState(0);
  React.useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const tick = () => {
      router.refresh();
      setStamp(Date.now());
    };
    const start = () => {
      if (timer) return;
      timer = setInterval(tick, ms);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        tick();
        start();
      } else stop();
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [router, ms]);
  return stamp;
}

/** "Ahora" que avanza cada `ms` (para los contadores de espera). Arranca con el valor del servidor para no desfasar la hidratación. */
export function useNow(serverNow: number, ms = 20_000) {
  const [now, setNow] = React.useState(serverNow);
  React.useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  // Si el servidor mandó datos más nuevos que el reloj local (refresh), usá el mayor.
  return Math.max(now, serverNow);
}
