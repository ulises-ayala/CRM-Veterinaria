"use client";

import { ArrowRight, BedDouble, Check, Hospital, Stethoscope, Store, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/format";
import { CarouselDots, RAIL, SLIDE, useSnapCarousel } from "./bits/carousel";
import { FadeIn } from "./bits/fade-in";
import { Container, Sheet, SheetHeader } from "./sheet";

type Audience = { title: string; text: string; bullets: string[]; plan: string; Icon: LucideIcon };

/** Cada tipo de veterinaria con lo que más usa y el plan que le corresponde (los planes están en pricing-plans.tsx). */
const AUDIENCES: Audience[] = [
  {
    title: "Consultorio y domicilio",
    text: "Para el veterinario que atiende solo, con una persona en el mostrador o casa por casa.",
    bullets: ["Fichas e historia clínica desde el celular", "Vacunas con la próxima dosis calculada", "Recordatorios con el WhatsApp ya escrito"],
    plan: "Consultorio",
    Icon: Stethoscope,
  },
  {
    title: "Clínica con mostrador",
    text: "Para equipos que reciben, atienden y cobran todo el día sin perder tiempo entre pantallas.",
    bullets: ["Agenda por profesional y sala de espera", "Cobros, caja diaria y cuentas corrientes", "Estadísticas y reportes para Excel"],
    plan: "Clínica",
    Icon: Hospital,
  },
  {
    title: "Internación y guardias",
    text: "Para clínicas con pacientes internados que necesitan saber qué toca y cuándo, aunque no estén ahí.",
    bullets: ["Mapa de jaulas y plan de dosis con las atrasadas", "Evolución con signos vitales y curva", "Epicrisis al dar el alta"],
    plan: "Clínica",
    Icon: BedDouble,
  },
  {
    title: "Petshop, estética y guardería",
    text: "Para negocios que combinan atención, productos y servicios que se repiten.",
    bullets: ["Punto de venta con lector de código de barras", "Stock, compras y alertas de stock mínimo", "Baño, peluquería y reservas de guardería"],
    plan: "Clínica",
    Icon: Store,
  },
];

/** Para quién es: cuatro puntos de partida según cómo trabaja cada veterinaria. En el celular, carrusel. */
export function Audiences() {
  const rail = useSnapCarousel<HTMLUListElement>();
  return (
    <Sheet id="veterinarias" labelledBy="veterinarias-titulo">
      <Container>
        <SheetHeader id="veterinarias-titulo" eyebrow="Para cada veterinaria" title="Se adapta a cómo" muted="trabajás vos." center>
          Elegí el punto de partida que más se parece a tu veterinaria. Empezás por lo que más necesitás y sumás el resto cuando quieras.
        </SheetHeader>

        <ul ref={rail.ref} className={cn(RAIL, "mt-10 sm:mt-14 lg:grid-cols-4")}>
          {AUDIENCES.map(({ title, text, bullets, plan, Icon }, i) => (
            <FadeIn as="li" key={title} delay={i * 0.06} className={cn(SLIDE, "glass flex flex-col rounded-[28px] p-6")}>
              <span className="grid size-11 place-items-center rounded-full bg-night text-night-fg" aria-hidden>
                <Icon className="size-5" strokeWidth={1.75} />
              </span>
              <h3 className="mt-6 text-[21px] font-medium leading-tight tracking-[-0.03em] text-ink">{title}</h3>
              <p className="mt-2 text-[14.5px] leading-snug text-ink-2">{text}</p>
              <ul className="mt-5 flex-1 space-y-2.5 text-[14.5px] text-ink">
                {bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5">
                    <span className="mt-px grid size-5 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-800">
                      <Check className="size-3" strokeWidth={3} aria-hidden />
                    </span>
                    {b}
                  </li>
                ))}
              </ul>
              <a
                href="#planes"
                className="pill-white group mt-6 flex h-11 items-center justify-between rounded-full pl-4 pr-1.5 text-[14px] font-medium text-ink"
              >
                <span>
                  <span className="text-ink-2">Plan sugerido: </span>
                  {plan}
                </span>
                <span className="grid size-8 place-items-center rounded-full bg-night text-night-fg transition-transform duration-200 ease-[var(--ease-out)] group-hover:translate-x-0.5" aria-hidden>
                  <ArrowRight className="size-4" strokeWidth={1.75} />
                </span>
              </a>
            </FadeIn>
          ))}
        </ul>
        <CarouselDots className="mt-4 lg:hidden" labels={AUDIENCES.map((a) => `Ver ${a.title}`)} active={rail.active} onSelect={rail.scrollTo} />
      </Container>
    </Sheet>
  );
}
