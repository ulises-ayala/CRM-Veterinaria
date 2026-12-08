"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Bell, CalendarPlus, MessageCircle, Smartphone } from "lucide-react";
import { SCENES } from "@/lib/assets";
import { cn } from "@/lib/format";
import { FadeIn } from "./bits/fade-in";
import { WhatsAppIcon } from "./bits/whatsapp-icon";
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

/** Íconos de la barra de estado de iOS (señal, wifi, batería), dibujados a mano. */
function StatusIcons() {
  return (
    <span className="flex items-center gap-[5px]" aria-hidden>
      <svg viewBox="0 0 18 12" className="h-[9px] w-auto" fill="currentColor">
        <rect x="0" y="8" width="3" height="4" rx="1" />
        <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
        <rect x="10" y="3" width="3" height="9" rx="1" />
        <rect x="15" y="0" width="3" height="12" rx="1" />
      </svg>
      <svg viewBox="0 0 16 12" className="h-[9px] w-auto" fill="currentColor">
        <path d="M8 2.4c2.3 0 4.4.9 6 2.4l1.2-1.3A10.2 10.2 0 0 0 8 .6 10.2 10.2 0 0 0 .8 3.5L2 4.8a8.5 8.5 0 0 1 6-2.4Zm0 3.6c1.3 0 2.5.5 3.4 1.3l1.2-1.3A6.6 6.6 0 0 0 8 4.2a6.6 6.6 0 0 0-4.6 1.8l1.2 1.3C5.5 6.5 6.7 6 8 6Zm0 3.5c-.5 0-1 .2-1.3.5L8 11.4 9.3 10c-.3-.3-.8-.5-1.3-.5Z" />
      </svg>
      <span className="relative flex h-[10px] w-[21px] items-center rounded-[3px] border border-current/40 p-[1.5px]">
        <span className="h-full w-[78%] rounded-[1.5px] bg-current" />
        <span className="absolute -right-[3px] top-1/2 h-[4px] w-[1.5px] -translate-y-1/2 rounded-r-full bg-current/40" />
      </span>
    </span>
  );
}

/**
 * iPhone en CSS: marco de titanio, Dynamic Island y pantalla bloqueada con foto de fondo.
 * Recorrido: llega la notificación de WhatsApp → la toca y se abre el portal (captura real) → toca "Escribinos".
 */
function Phone({ beat, pref, started }: { beat: number; pref: MotionPreference; started: boolean }) {
  const portal = beat >= 1;
  const banner = started && (beat === 0 || beat === 1);
  return (
    <div className="relative mx-auto w-[264px] sm:w-[290px]">
      {/* Botones laterales del marco */}
      <span aria-hidden className="absolute -left-[3px] top-[17%] h-[5%] w-[3px] rounded-l-sm bg-[#3b3e43]" />
      <span aria-hidden className="absolute -left-[3px] top-[25%] h-[9%] w-[3px] rounded-l-sm bg-[#3b3e43]" />
      <span aria-hidden className="absolute -left-[3px] top-[36%] h-[9%] w-[3px] rounded-l-sm bg-[#3b3e43]" />
      <span aria-hidden className="absolute -right-[3px] top-[28%] h-[14%] w-[3px] rounded-r-sm bg-[#3b3e43]" />
      <div className="rounded-[52px] bg-[linear-gradient(145deg,#5b5f66,#25272b_35%,#3d4046_70%,#1d1f22)] p-[3px] shadow-[0_40px_80px_-30px_rgb(15_23_42/0.55),0_12px_28px_-12px_rgb(15_23_42/0.35)]">
        <div className="rounded-[49px] bg-black p-[9px]">
          <div className="relative aspect-[390/844] overflow-hidden rounded-[40px] bg-paper">
            {/* Portal (captura real) */}
            <Image
              src="/images/screens/portal-movil.webp"
              alt="Portal del dueño en el celular: Carolina ve a sus mascotas y lo que les toca"
              fill
              sizes="290px"
              className={cn("object-cover object-top transition-opacity", FADE, portal ? "opacity-100" : "opacity-0")}
            />
            {/* Resalta el estado de la mascota */}
            <span
              aria-hidden
              className={cn("absolute left-[5.2%] top-[78.6%] h-[9.4%] w-[89.6%] rounded-[16px] ring-2 ring-brand transition-opacity duration-500", beat === 2 ? "opacity-100" : "opacity-0")}
            />
            {/* Toque en "Escribinos" */}
            <span
              aria-hidden
              className={cn("absolute left-[4.9%] top-[91.1%] h-[6.6%] w-[74.4%] rounded-full bg-snow/25 transition-opacity duration-200", beat === 3 ? "opacity-100" : "opacity-0")}
            />
            {beat === 3 && <Tap at={{ left: "42%", top: "94.3%" }} />}
            <span
              aria-hidden
              className={cn("absolute inset-x-[12%] bottom-[11%] z-20 rounded-full bg-black/80 px-3 py-2 text-center text-[11px] font-medium text-snow backdrop-blur-md transition-opacity duration-300", beat === 3 ? "opacity-100 delay-700" : "opacity-0")}
            >
              Abriendo WhatsApp…
            </span>

            {/* Pantalla bloqueada */}
            <div aria-hidden className={cn("absolute inset-0 z-10 text-snow transition-opacity", FADE, portal ? "pointer-events-none opacity-0" : "opacity-100")}>
              <Image src={SCENES.hogarAbrazo} alt="" fill sizes="290px" className="object-cover object-[62%_50%]" />
              <span className="absolute inset-0 bg-[linear-gradient(180deg,rgb(0_0_0/0.38),rgb(0_0_0/0.05)_38%,rgb(0_0_0/0.15)_70%,rgb(0_0_0/0.45))]" />
              <p className="relative mt-[22%] text-center text-[13px] font-semibold tracking-[-0.01em] text-snow/90 [text-shadow:0_1px_6px_rgb(0_0_0/0.25)]">martes 8 de diciembre</p>
              <p className="relative mt-0.5 text-center font-display text-[78px] font-semibold leading-[0.95] tracking-[-0.045em] tnum [text-shadow:0_2px_14px_rgb(0_0_0/0.2)]">10:42</p>
              {/* Linterna y cámara */}
              <span className="absolute bottom-[6%] left-[10%] grid size-[42px] place-items-center rounded-full bg-black/35 backdrop-blur-md">
                <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d="M8 2h8v4l-2 4v11a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V10L8 6V2Z" /><path d="M8 6h8" /></svg>
              </span>
              <span className="absolute bottom-[6%] right-[10%] grid size-[42px] place-items-center rounded-full bg-black/35 backdrop-blur-md">
                <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z" /><circle cx="12" cy="13" r="3.5" /></svg>
              </span>
            </div>

            {/* Notificación de iOS */}
            <div
              aria-hidden
              className={cn(
                "absolute inset-x-[3.5%] top-[39%] z-20 flex items-start gap-2.5 rounded-[20px] bg-snow/60 p-[11px] text-black shadow-[0_10px_30px_-10px_rgb(0_0_0/0.4)] ring-1 ring-snow/40 backdrop-blur-2xl backdrop-saturate-150 transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]",
                banner ? "translate-y-0 scale-100 opacity-100" : "opacity-0",
                !banner && pref === "full" && "translate-y-6 scale-95",
                beat === 1 && "!opacity-0 duration-300",
              )}
            >
              <span className="grid size-[34px] shrink-0 place-items-center rounded-[8px] bg-[linear-gradient(180deg,#5ef27a,#25c043)] text-snow">
                <WhatsAppIcon className="size-[21px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-2 text-[12px] font-semibold leading-tight tracking-[-0.01em]">
                  <span className="truncate">Veterinaria San Roque</span>
                  <span className="shrink-0 text-[10.5px] font-normal text-black/45">ahora</span>
                </p>
                <p className="mt-[2px] text-[11.5px] leading-[1.3] tracking-[-0.005em] text-black/85">Hola Carolina 🐾 A Luna le toca la desparasitación el viernes. ¿Te reservamos turno?</p>
              </div>
            </div>
            {beat === 1 && <Tap at={{ left: "50%", top: "44%" }} />}

            {/* Barra de estado, Dynamic Island e indicador de inicio (siempre arriba de todo) */}
            <div aria-hidden className={cn("absolute inset-x-0 top-0 z-30 flex h-[6.2%] items-center justify-between px-[9%] pt-[1.5%] text-[11.5px] font-semibold transition-colors duration-500", portal ? "text-black" : "text-snow")}>
              <span className="tnum">{portal ? "10:42" : "Personal"}</span>
              <StatusIcons />
            </div>
            <span aria-hidden className="absolute left-1/2 top-[1.4%] z-30 h-[3.7%] w-[32%] -translate-x-1/2 rounded-full bg-black" />
            <span aria-hidden className={cn("absolute bottom-[1.1%] left-1/2 z-30 h-[4px] w-[36%] -translate-x-1/2 rounded-full transition-colors duration-500", portal ? "bg-black/80" : "bg-snow/90")} />
          </div>
        </div>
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
