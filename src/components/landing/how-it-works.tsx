"use client";

import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CalendarClock, Check, CheckCheck, ChevronRight, MessageCircle, Syringe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PetPhoto } from "@/components/ui/pet-photo";
import { petPhotoPath } from "@/lib/assets";
import { cn } from "@/lib/format";
import { CarouselDots, RAIL, SLIDE, useSnapCarousel } from "./bits/carousel";
import { type MotionPreference, travel, useElapsed, useMotionPreference, usePlayback } from "./bits/motion-preference";
import { Container, Sheet, SheetHeader } from "./sheet";

/*
 * Cada paso es una miniatura de la interfaz dibujada en HTML/CSS y con su propia microanimación,
 * que corre cuando el paso se activa. Antes de correr y al terminar, la miniatura muestra su estado final
 * (por eso el contenido siempre se lee completo). Son decorativas (aria-hidden): el texto de los 4 pasos
 * está siempre en el DOM como lista.
 */

type ChipProps = { active: boolean; runKey: number; pref: MotionPreference; upcoming: boolean };

const FIELD = "flex items-center justify-between rounded-control border bg-field px-3 py-2 transition-colors duration-200";

/** Texto que se escribe: reserva el ancho final (invisible) y superpone lo tipeado. */
function Typed({ text, n, caret }: { text: string; n: number; caret: boolean }) {
  return (
    <span className="relative">
      <span className="invisible">{text}</span>
      <span className="absolute left-0 top-0 whitespace-pre">
        {text.slice(0, n)}
        {caret && <span className="ml-px inline-block h-[13px] w-px translate-y-[2px] animate-pulse bg-ink" />}
      </span>
    </span>
  );
}

const clamp = (v: number, max: number) => Math.max(0, Math.min(max, Math.floor(v)));

function RegisterChip({ active, runKey, pref, upcoming }: ChipProps) {
  const t = useElapsed(active, runKey, 2900, upcoming);
  const vac = "Antirrábica";
  const date = "04/12/2026";
  const nVac = clamp((t - 300) / 55, vac.length);
  const nDate = clamp((t - 1150) / 50, date.length);
  const typingVac = t >= 300 && nVac < vac.length;
  const typingDate = t >= 1150 && nDate < date.length;
  const pressed = t >= 2050 && t < 2250;
  const saved = t >= 2250;
  return (
    <div className="space-y-2 text-[13px]" aria-hidden>
      <p className="font-display text-[15px] font-semibold tracking-[-0.015em]">Registrar evento · Luna</p>
      <div className={cn(FIELD, typingVac ? "border-brand" : "border-line-strong")}>
        <span className="text-ink-3">Vacuna</span><span className="font-medium"><Typed text={vac} n={nVac} caret={typingVac} /></span>
      </div>
      <div className={cn(FIELD, typingDate ? "border-brand" : "border-line-strong")}>
        <span className="text-ink-3">Fecha</span><span className="tnum font-medium"><Typed text={date} n={nDate} caret={typingDate} /></span>
      </div>
      <span
        className={cn(
          "flex h-9 items-center justify-center gap-1.5 rounded-full text-[13px] font-medium transition-[background-color,transform] duration-150",
          saved ? "bg-ok text-snow" : pressed ? "bg-night-2 text-night-fg" : "bg-night text-night-fg",
          pressed && pref === "full" && "scale-[0.97]",
        )}
      >
        {saved ? <><Check className="size-4" strokeWidth={3} /> Guardado</> : "Guardar"}
      </span>
    </div>
  );
}

function ScheduleChip({ active, runKey, pref, upcoming }: ChipProps) {
  const t = useElapsed(active, runKey, 2200, upcoming);
  const final = "04/12/2027";
  const chars = [...final].map((c, i) => {
    if (c === "/") return "/";
    if (t < 300) return "·";
    return t >= 550 + i * 85 ? c : "·"; // la fecha aparece de izquierda a derecha
  });
  const pill = t >= 350;
  const badge = t >= 1500;
  const slide = (on: boolean) => cn("transition-[opacity,transform] duration-400 ease-out", on ? "opacity-100" : "opacity-0", !on && pref === "full" && "translate-y-1");
  return (
    <div className="space-y-2.5" aria-hidden>
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-full bg-brand-100 text-brand-800"><Syringe className="size-[18px]" strokeWidth={1.75} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold leading-tight">Antirrábica</p>
          <p className="text-[12.5px] text-ink-2">Próxima dosis</p>
        </div>
        <span className={cn("rounded-full bg-field px-2 py-0.5 text-[11px] font-medium text-ink-2", slide(pill))}>+12 meses</span>
      </div>
      <p className="display-num tnum text-[30px] leading-none">{chars.join("")}</p>
      <div className={slide(badge)}>
        <Badge tone="ok" dot><CalendarClock className="size-3" /> Agendada, sin que hagas nada</Badge>
      </div>
    </div>
  );
}

function NoticeChip({ active, runKey, pref, upcoming }: ChipProps) {
  const t = useElapsed(active, runKey, 4600, upcoming);
  const typing = t >= 300 && t < 1500;
  const msg = t >= 1500;
  const sent = t >= 2300;
  const seen = t >= 3500;
  const rise = (on: boolean) => cn("transition-[opacity,transform] duration-300 ease-out", on ? "opacity-100" : "opacity-0", !on && pref === "full" && "translate-y-1");
  return (
    <div className="space-y-2" aria-hidden>
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-ink-3"><MessageCircle className="size-3.5" /> WhatsApp · 3 días antes</p>
      <div className="grid">
        <p className={cn("col-start-1 row-start-1 flex h-[38px] w-[58px] items-center justify-center gap-1 self-start rounded-2xl rounded-bl-md bg-[#eaf7e6] transition-opacity duration-200", typing ? "opacity-100" : "opacity-0")}>
          <span className="wa-dot size-1.5 rounded-full bg-[#0b2e13]/60" /><span className="wa-dot size-1.5 rounded-full bg-[#0b2e13]/60" /><span className="wa-dot size-1.5 rounded-full bg-[#0b2e13]/60" />
        </p>
        <p className={cn("col-start-1 row-start-1 rounded-2xl rounded-bl-md bg-[#eaf7e6] px-3.5 py-2.5 text-[13.5px] leading-snug text-[#0b2e13]", rise(msg))}>
          Hola Carolina, a Luna le toca la antirrábica el 04/12. ¿Te reservamos turno?
        </p>
      </div>
      <p className="grid h-4 text-[12px] text-ink-2">
        <span className={cn("col-start-1 row-start-1 flex items-center gap-1 transition-opacity duration-300", sent && !seen ? "opacity-100" : "opacity-0")}><Check className="size-3.5" strokeWidth={3} /> Enviado</span>
        <span className={cn("col-start-1 row-start-1 flex items-center gap-1 transition-opacity duration-300", seen ? "opacity-100" : "opacity-0")}><CheckCheck className="size-3.5 text-info" strokeWidth={3} /> Visto</span>
      </p>
    </div>
  );
}

function PortalChip({ active, runKey, pref, upcoming }: ChipProps) {
  const t = useElapsed(active, runKey, 4200, upcoming);
  const card = t >= 100;
  const badge = t >= 900;
  const button = t >= 1500;
  const tapping = t >= 2400 && t < 3100;
  const pressed = t >= 2600 && t < 2850;
  const done = t >= 2850;
  return (
    <div className="space-y-2.5" aria-hidden>
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-ink-3"><Bell className="size-3.5" /> Portal de Carolina</p>
      <div className={cn("flex items-center gap-3 rounded-[18px] border border-edge bg-field p-2.5 transition-[opacity,transform] duration-500 ease-out", card ? "opacity-100" : "opacity-0", !card && pref === "full" && "translate-y-2")}>
        <PetPhoto species="DOG" photoUrl={petPhotoPath("Luna")} size="md" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-[17px] font-medium leading-none tracking-[-0.03em]">Luna</p>
          <p className="mt-1 truncate text-[12.5px] text-ink-2">Antirrábica · <span className="tnum">04/12</span></p>
        </div>
        <ChevronRight className="size-4 text-ink-3" />
      </div>
      <div className={cn("transition-opacity duration-300", badge ? "opacity-100" : "opacity-0")}>
        <Badge tone="warn" dot>Le toca en 3 días</Badge>
      </div>
      <div className={cn("relative transition-opacity duration-300", button ? "opacity-100" : "opacity-0")}>
        <span
          className={cn(
            "flex h-9 items-center justify-center gap-1.5 rounded-full text-[13px] font-medium transition-[background-color,transform] duration-150",
            done ? "bg-ok text-snow" : pressed ? "bg-night-2 text-night-fg" : "bg-night text-night-fg",
            pressed && pref === "full" && "scale-[0.97]",
          )}
        >
          {done ? <><Check className="size-4" strokeWidth={3} /> Turno pedido</> : "Pedir turno"}
        </span>
        {tapping && <span className="tap-ring absolute left-1/2 top-1/2 size-9 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink/20" />}
      </div>
    </div>
  );
}

const STEPS = [
  { title: "Registrás la vacuna en la ficha", text: "Elegís la vacuna y la fecha. Son dos toques.", Chip: RegisterChip, dwell: 3900 },
  { title: "Huella agenda la próxima dosis", text: "Según el plan sanitario de tu clínica, la fecha queda calculada.", Chip: ScheduleChip, dwell: 3400 },
  { title: "Le avisa al dueño", text: "Unos días antes, por WhatsApp o email, con el mensaje ya escrito.", Chip: NoticeChip, dwell: 5400 },
  { title: "El dueño lo ve en su portal", text: "Con su mascota, la fecha y un botón para pedir turno.", Chip: PortalChip, dwell: 5000 },
];
const LAST = STEPS.length - 1;
/** Pausa después del último paso, antes de volver a empezar */
const TAIL = 2000;
/** El hilo se llena hacia el paso siguiente durante los últimos ms del paso actual */
const LEAD = 900;

export function HowItWorks() {
  const pref = useMotionPreference();
  const ref = useRef<HTMLDivElement>(null);
  const { playing, bind } = usePlayback(ref, { threshold: 0.35 });
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [runKey, setRunKey] = useState(0);
  // Las miniaturas muestran su estado final hasta que la historia arranca por primera vez (al entrar en pantalla)
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (playing) setStarted(true);
  }, [playing]);

  // En desktop los cuatro pasos se ven juntos y los que vienen esperan vacíos su turno. En el celular están
  // apilados: uno vacío parece roto mientras se scrollea, así que los que vienen muestran su estado final.
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const last = index === LAST;
    const ids: ReturnType<typeof setTimeout>[] = [];
    if (!last) ids.push(setTimeout(() => setLeaving(true), STEPS[index].dwell - LEAD));
    ids.push(setTimeout(() => { setLeaving(false); setIndex((index + 1) % STEPS.length); }, STEPS[index].dwell + (last ? TAIL : 0)));
    return () => ids.forEach(clearTimeout);
  }, [playing, index, runKey]);

  const jump = useCallback((i: number) => {
    setIndex(i);
    setLeaving(false);
    setRunKey((k) => k + 1);
  }, []);

  // Hasta lg los pasos son un carrusel: sigue al paso activo y, si el usuario desliza, ese paso pasa a ser el activo
  const { ref: railRef, scrollTo } = useSnapCarousel<HTMLOListElement>({
    slides: ":scope > li",
    onSettle: (i) => {
      if (i !== index) jump(i);
    },
  });
  useEffect(() => {
    scrollTo(index);
  }, [index, scrollTo]);

  // 0..3: cuánto del hilo está lleno (en pasos)
  const fill = Math.min(LAST, index + (leaving ? 1 : 0));
  const wrapping = index === 0 && !leaving;
  const fillTransition = { duration: leaving ? LEAD / 1000 : wrapping ? 0.5 : 0.4, ease: leaving ? ("linear" as const) : ("easeOut" as const) };

  return (
    <Sheet id="como-funciona" labelledBy="como-titulo">
      <Container>
        <SheetHeader id="como-titulo" eyebrow="Cómo funciona" title="Registrás una vacuna." muted="Huella se acuerda del resto.">
          Cuatro pasos que pasan solos, desde el consultorio hasta el celular del dueño. Tocá uno para verlo de nuevo.
        </SheetHeader>

        <div ref={ref} {...bind} className="mt-14 sm:mt-20">
          <ol ref={railRef} className={cn(RAIL, "lg:grid-cols-4")}>
            {/* Hilo que se llena (desktop); en el carrusel lo reemplazan los puntos */}
            <span aria-hidden className="absolute left-5 right-[calc(25%-38px)] top-5 hidden h-0.5 rounded-full bg-line-strong lg:block" />
            <motion.span
              aria-hidden
              className="absolute left-5 right-[calc(25%-38px)] top-5 hidden h-0.5 origin-left rounded-full bg-night lg:block"
              initial={false}
              animate={{ scaleX: fill / LAST }}
              transition={fillTransition}
            />
            {STEPS.map(({ title, text, Chip }, i) => {
              const isActive = index === i;
              const done = i < index;
              return (
                <motion.li
                  key={`${title}-${pref}`}
                  className={cn(SLIDE, "relative flex flex-col lg:pt-16")}
                  initial={pref === "reduced" ? false : { opacity: 0, y: travel(pref, 12) }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "0px 0px -8% 0px" }}
                  transition={{ duration: 0.5, delay: i * 0.08, ease: [0.23, 1, 0.32, 1] }}
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden
                    onClick={() => jump(i)}
                    className={cn(
                      "absolute left-0 top-0 hidden size-10 place-items-center rounded-full font-display text-[15px] font-semibold transition-[background-color,color,box-shadow] duration-300 active:scale-95 lg:grid",
                      isActive ? "bg-night text-night-fg shadow-[0_0_0_5px_color-mix(in_oklch,var(--night)_12%,transparent)]" : done ? "pill-white text-ink" : "pill-white text-ink-3",
                    )}
                  >
                    {i + 1}
                  </button>
                  <div className={cn("glass flex flex-1 flex-col rounded-[28px] p-2 transition-colors duration-300", isActive && "bg-white/85")}>
                    {/* Click en la miniatura: salta a ese paso (conveniencia para mouse; el teclado usa el título) */}
                    <div
                      aria-hidden
                      onClick={() => jump(i)}
                      className={cn(
                        "min-h-[212px] cursor-pointer rounded-[22px] bg-sunken p-4 transition-opacity duration-300",
                        !isActive && "opacity-70",
                      )}
                    >
                      <Chip active={isActive && started} runKey={runKey} pref={pref} upcoming={wide && started && i > index} />
                    </div>
                    <div className="px-3 pb-3 pt-4">
                      <p aria-hidden className="mb-1 text-[12.5px] font-semibold text-ink-3 lg:hidden">Paso {i + 1} de {STEPS.length}</p>
                      <h3 className="text-[20px] font-medium leading-tight tracking-[-0.025em]">
                        <button
                          type="button"
                          aria-current={isActive ? "step" : undefined}
                          onClick={() => jump(i)}
                          className="rounded-md text-left outline-offset-4"
                        >
                          <span className="sr-only">Paso {i + 1}: </span>{title}
                        </button>
                      </h3>
                      <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{text}</p>
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </ol>
          <CarouselDots
            className="mt-4 lg:hidden"
            labels={STEPS.map((s, i) => `Ver paso ${i + 1}: ${s.title}`)}
            active={index}
            onSelect={jump}
          />
        </div>
      </Container>
    </Sheet>
  );
}
