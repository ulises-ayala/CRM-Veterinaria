"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Bell, CalendarPlus, MessageCircle, PawPrint, Smartphone } from "lucide-react";
import { cn } from "@/lib/format";
import { FadeIn } from "./bits/fade-in";
import { type MotionPreference, useMotionPreference, usePlayback } from "./bits/motion-preference";
import { Container, Sheet, SheetHeader } from "./sheet";

const BENEFITS = [
  { Icon: CalendarPlus, title: "Ven la próxima vacuna", text: "Cada mascota con su historial y la fecha de lo que viene, sin tener que llamar." },
  { Icon: Bell, title: "Reciben el aviso a tiempo", text: "Les llega por WhatsApp o email unos días antes del vencimiento." },
  { Icon: MessageCircle, title: "Piden turno por WhatsApp", text: "Un botón los lleva directo a escribirle a tu clínica." },
  { Icon: Smartphone, title: "Sin instalar nada", text: "Entran con un enlace al email, sin contraseña. Funciona en cualquier celular." },
];

/*
 * Recorrido del dueño en el celular, en 4 tiempos. `benefit` es el índice del beneficio que se resalta.
 * 0 llega el aviso · 1 toca el enlace y se abre el portal · 2 ve lo que le toca · 3 toca "Escribinos".
 */
const BEATS = [
  { ms: 2600, benefit: 1 },
  { ms: 2400, benefit: 3 },
  { ms: 2400, benefit: 0 },
  { ms: 3600, benefit: 2 }, // incluye la pausa antes de repetir
];

/** Cuánto dura el fundido entre la pantalla de bloqueo y el portal */
const FADE = "duration-500 ease-out";

function Tap({ at }: { at: { left: string; top: string } }) {
  return <span aria-hidden className="tap-ring absolute z-30 size-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/50 ring-2 ring-brand" style={at} />;
}

/** Marco de celular en CSS: pantalla de bloqueo con el aviso → portal real → toque en "Escribinos". */
function Phone({ beat, pref, started }: { beat: number; pref: MotionPreference; started: boolean }) {
  const portal = beat >= 1;
  const banner = started && (beat === 0 || beat === 1);
  return (
    <div className="relative mx-auto w-[260px] rounded-[40px] border-[7px] border-night bg-night sm:w-[280px]">
      <div className="relative aspect-[390/844] overflow-hidden rounded-[32px] bg-paper">
        {/* Portal (captura real) */}
        <Image
          src="/images/product/portal-movil.webp"
          alt="Portal del dueño en el celular: Carolina ve a sus mascotas y lo que les toca"
          fill
          sizes="280px"
          className={cn("object-cover object-top transition-opacity", FADE, portal ? "opacity-100" : "opacity-0")}
        />
        {/* Resalta lo que le toca a Luna */}
        <span
          aria-hidden
          className={cn("absolute left-[8%] right-[8%] top-[71%] h-[19%] rounded-[14px] ring-2 ring-brand transition-opacity duration-500", beat === 2 ? "opacity-100" : "opacity-0")}
        />
        {/* Toque en "Escribinos" */}
        <span
          aria-hidden
          className={cn(
            "absolute left-[5.5%] top-[91.4%] h-[6%] w-[69.5%] rounded-[8px] bg-ink/25 transition-opacity duration-200",
            beat === 3 ? "opacity-100" : "opacity-0",
          )}
        />
        {beat === 3 && <Tap at={{ left: "40%", top: "94.5%" }} />}
        <span
          aria-hidden
          className={cn("absolute inset-x-[10%] bottom-[11%] z-20 rounded-full bg-ink px-3 py-2 text-center text-[11px] font-medium text-white transition-opacity duration-300", beat === 3 ? "opacity-100 delay-700" : "opacity-0")}
        >
          Abriendo WhatsApp…
        </span>

        {/* Pantalla de bloqueo con la notificación */}
        <div
          aria-hidden
          className={cn("night-scope absolute inset-0 z-10 bg-night text-night-fg transition-opacity", FADE, portal ? "pointer-events-none opacity-0" : "opacity-100")}
        >
          <div className="absolute inset-0 bg-[radial-gradient(120%_60%_at_50%_0%,color-mix(in_oklch,var(--brand)_35%,transparent),transparent_70%)]" />
          <p className="relative mt-12 text-center font-display text-[46px] font-semibold leading-none tracking-[-0.04em] tnum">10:42</p>
          <p className="relative mt-1 text-center text-[11px] text-night-fg-2">jueves 4 de diciembre</p>
        </div>
        <div
          aria-hidden
          className={cn(
            "absolute inset-x-2 top-24 z-20 flex items-start gap-2.5 rounded-2xl bg-white p-3 text-ink shadow-[0_8px_24px_-8px_rgb(0_0_0/0.45)] transition-[opacity,transform] duration-500 ease-out",
            banner ? "translate-y-0 opacity-100" : "opacity-0",
            !banner && pref === "full" && "-translate-y-8",
            beat === 1 && "!opacity-0 duration-300",
          )}
         
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-brand-fg"><PawPrint className="size-4" strokeWidth={1.75} /></span>
          <div className="min-w-0">
            <p className="flex items-baseline justify-between gap-2 text-[11px] font-semibold">San Roque <span className="font-normal text-ink-3">ahora</span></p>
            <p className="mt-0.5 text-[12px] leading-snug text-ink-2">A Luna le toca la desparasitación. ¿Te reservamos turno?</p>
          </div>
        </div>
        {beat === 1 && <Tap at={{ left: "50%", top: "25%" }} />}
      </div>
    </div>
  );
}

export function Owners() {
  const pref = useMotionPreference();
  const ref = useRef<HTMLDivElement>(null);
  const { playing } = usePlayback(ref, { pauseOnInteract: false, threshold: 0.35 });
  const [beat, setBeat] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (playing) setStarted(true);
  }, [playing]);

  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => setBeat((b) => (b + 1) % BEATS.length), BEATS[beat].ms);
    return () => clearTimeout(id);
  }, [playing, beat]);

  const lit = BEATS[beat].benefit;

  return (
    <Sheet tone="stage" id="para-los-duenos" labelledBy="duenos-titulo">
      <Container>
        <div ref={ref} className="grid grid-cols-1 items-center gap-14 lg:grid-cols-[auto_1fr] lg:gap-24">
          <FadeIn className="order-2 lg:order-1">
            <Phone beat={beat} pref={pref} started={started} />
          </FadeIn>
          <div className="order-1 lg:order-2">
            <SheetHeader id="duenos-titulo" eyebrow="Para los dueños" title="Los dueños ven todo" muted="desde el celular.">
              Vacunas, turnos y avisos de cada mascota, sin instalar nada ni recordar contraseñas.
            </SheetHeader>
            <ul className="mt-10 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {BENEFITS.map(({ Icon, title, text }, i) => (
                <FadeIn
                  as="li"
                  key={title}
                  delay={i * 0.08}
                  className={cn(
                    "flex gap-4 rounded-[24px] border p-4 transition-[background-color,border-color] duration-500",
                    lit === i ? "border-edge bg-white/85" : "border-transparent",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-500",
                      lit === i ? "bg-night text-night-fg" : "pill-white text-ink",
                    )}
                  >
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-[17px] tracking-[-0.015em]">{title}</h3>
                    <p className="mt-1 text-[14.5px] leading-relaxed text-ink-2">{text}</p>
                  </div>
                </FadeIn>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </Sheet>
  );
}
