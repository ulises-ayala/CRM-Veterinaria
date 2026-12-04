"use client";

import { motion, useInView } from "motion/react";
import { useReducedMotionSafe } from "./bits/use-reduced-motion";
import { useRef } from "react";
import { Bell, CalendarClock, Check, ChevronRight, MessageCircle, Syringe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PetPhoto } from "@/components/ui/pet-photo";
import { petPhotoPath } from "@/lib/assets";
import { BlurTitle } from "./bits/title";
import { Container, Sheet } from "./sheet";

/* Cada paso es una miniatura de la interfaz dibujada en HTML/CSS (nítida a cualquier tamaño). */

function RegisterChip() {
  return (
    <div className="space-y-2 text-[13px]" aria-hidden>
      <p className="font-display text-[15px] font-semibold tracking-[-0.02em]">Registrar evento · Luna</p>
      <div className="flex items-center justify-between rounded-control border border-line-strong bg-paper px-3 py-2">
        <span className="text-ink-3">Vacuna</span><span className="font-medium">Antirrábica</span>
      </div>
      <div className="flex items-center justify-between rounded-control border border-line-strong bg-paper px-3 py-2">
        <span className="text-ink-3">Fecha</span><span className="tnum font-medium">04/12/2026</span>
      </div>
      <span className="flex h-9 items-center justify-center rounded-control bg-brand text-[13px] font-semibold text-brand-fg">Guardar</span>
    </div>
  );
}

function ScheduleChip() {
  return (
    <div className="space-y-2.5" aria-hidden>
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-xl bg-brand-100 text-brand-800"><Syringe className="size-[18px]" /></span>
        <div className="min-w-0">
          <p className="text-[14px] font-semibold leading-tight">Antirrábica</p>
          <p className="text-[12.5px] text-ink-2">Próxima dosis</p>
        </div>
      </div>
      <p className="display-num tnum text-[30px] leading-none">04/12/2027</p>
      <Badge tone="ok" dot><CalendarClock className="size-3" /> Agendada, sin que hagas nada</Badge>
    </div>
  );
}

function NoticeChip() {
  return (
    <div className="space-y-2" aria-hidden>
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-ink-3"><MessageCircle className="size-3.5" /> WhatsApp · 3 días antes</p>
      <p className="rounded-2xl rounded-bl-md bg-[#eaf7e6] px-3.5 py-2.5 text-[13.5px] leading-snug text-[#0b2e13]">
        Hola Carolina, a Luna le toca la antirrábica el 04/12. ¿Te reservamos turno?
      </p>
      <p className="flex items-center gap-1 text-[12px] text-ink-3"><Check className="size-3.5 text-info" strokeWidth={3} /> Enviado y visto</p>
    </div>
  );
}

function PortalChip() {
  return (
    <div className="space-y-2.5" aria-hidden>
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-ink-3"><Bell className="size-3.5" /> Portal de Carolina</p>
      <div className="flex items-center gap-3 rounded-card border border-line bg-paper p-2.5">
        <PetPhoto species="DOG" photoUrl={petPhotoPath("Luna")} size="md" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-[17px] font-semibold leading-none tracking-[-0.03em]">Luna</p>
          <p className="mt-1 truncate text-[12.5px] text-ink-2">Antirrábica · <span className="tnum">04/12</span></p>
        </div>
        <ChevronRight className="size-4 text-ink-3" />
      </div>
      <Badge tone="warn" dot>Le toca en 3 días</Badge>
    </div>
  );
}

const STEPS = [
  { title: "Registrás la vacuna en la ficha", text: "Elegís la vacuna y la fecha. Son dos toques.", Chip: RegisterChip },
  { title: "Huella agenda la próxima dosis", text: "Según el plan sanitario de tu clínica, la fecha queda calculada.", Chip: ScheduleChip },
  { title: "Le avisa al dueño", text: "Unos días antes, por WhatsApp o email, con el mensaje ya escrito.", Chip: NoticeChip },
  { title: "El dueño lo ve en su portal", text: "Con su mascota, la fecha y un botón para pedir turno.", Chip: PortalChip },
];

const STEP_GAP = 0.55;

export function HowItWorks() {
  const ref = useRef<HTMLOListElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const reduce = useReducedMotionSafe();
  const show = inView || !!reduce;

  return (
    <Sheet tone="paper" id="como-funciona" labelledBy="como-titulo">
      <Container>
        <div className="max-w-[46rem]">
          <p className="mb-4 text-[12px] font-semibold uppercase tracking-[0.08em] text-brand-800">Cómo funciona</p>
          <h2 id="como-titulo" className="text-[36px] leading-[1] tracking-[-0.045em] sm:text-[56px]">
            <BlurTitle text="Registrás una vacuna. Huella se acuerda del resto." />
          </h2>
        </div>

        <ol ref={ref} className="relative mt-14 grid grid-cols-1 gap-5 sm:mt-20 lg:grid-cols-4 lg:gap-6">
          {/* Línea que se llena: horizontal en desktop, vertical en mobile */}
          <span aria-hidden className="absolute bottom-5 left-[19px] top-5 w-0.5 bg-line lg:left-5 lg:right-[calc(25%-38px)] lg:bottom-auto lg:h-0.5 lg:w-auto" />
          <motion.span
            aria-hidden
            className="absolute bottom-5 left-[19px] top-5 w-0.5 origin-top bg-brand lg:hidden"
            initial={false}
            animate={{ scaleY: reduce || show ? 1 : 0 }}
            transition={{ duration: STEP_GAP * 3 + 0.3, ease: "linear" }}
          />
          <motion.span
            aria-hidden
            className="absolute left-5 right-[calc(25%-38px)] top-5 hidden h-0.5 origin-left bg-brand lg:block"
            initial={false}
            animate={{ scaleX: reduce || show ? 1 : 0 }}
            transition={{ duration: STEP_GAP * 3 + 0.3, ease: "linear" }}
          />
          {STEPS.map(({ title, text, Chip }, i) => (
            <motion.li
              key={title}
              className="relative pl-12 lg:pl-0 lg:pt-14"
              initial={false}
              animate={reduce || show ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
              transition={{ duration: 0.55, delay: i * STEP_GAP, ease: [0.23, 1, 0.32, 1] }}
            >
              <span className="absolute left-0 top-0 grid size-10 place-items-center rounded-full border-2 border-brand bg-paper font-display text-[15px] font-bold text-brand-800">{i + 1}</span>
              <div className="rounded-card border border-line bg-surface p-4">
                <Chip />
              </div>
              <h3 className="mt-4 text-[21px] leading-tight tracking-[-0.03em]">{title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{text}</p>
            </motion.li>
          ))}
        </ol>
      </Container>
    </Sheet>
  );
}
