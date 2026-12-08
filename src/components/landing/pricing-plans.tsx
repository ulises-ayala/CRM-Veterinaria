"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { contactWhatsAppUrl } from "@/lib/contact";
import { cn } from "@/lib/format";
import { CarouselDots, RAIL, SLIDE, useSnapCarousel } from "./bits/carousel";
import { FadeIn } from "./bits/fade-in";

/**
 * Planes (precio mensual de referencia en dólares). Pagando el año se cobran 10 meses: 2 de regalo.
 * Para cambiar precios o lo que incluye cada plan, se edita solo esta lista.
 */
const PLANS = [
  {
    name: "Consultorio",
    price: 25,
    for: "Para el veterinario que atiende solo o con una persona en el mostrador.",
    features: ["Hasta 2 usuarios", "Fichas, historia clínica y vacunas", "Recordatorios y avisos por WhatsApp", "Agenda y sala de espera", "Portal para los dueños"],
  },
  {
    name: "Clínica",
    price: 50,
    featured: true,
    for: "Para la clínica con mostrador, internación y petshop.",
    features: ["Hasta 6 usuarios", "Todo lo de Consultorio", "Internación y guardería", "Punto de venta, inventario y compras", "Caja y cuentas corrientes", "Estadísticas y reportes"],
  },
  {
    name: "Centro",
    price: 80,
    for: "Para equipos grandes que quieren arrancar acompañados.",
    features: ["Usuarios ilimitados", "Todo lo de Clínica", "Cargamos tus datos desde Excel", "Capacitación para tu equipo", "Soporte prioritario por WhatsApp"],
  },
] as const;

const FREE_MONTHS = 2;
const PAID_MONTHS = 12 - FREE_MONTHS;

type Period = "monthly" | "yearly";
const PERIODS: { value: Period; label: string }[] = [
  { value: "monthly", label: "Mensual" },
  { value: "yearly", label: "Anual" },
];

export function PricingPlans() {
  const [period, setPeriod] = useState<Period>("monthly");
  const yearly = period === "yearly";
  // Hasta lg, los planes son un carrusel que se desliza; en desktop, tres columnas
  const rail = useSnapCarousel<HTMLDivElement>();

  return (
    <>
      <PeriodSwitch value={period} onChange={setPeriod} />

      <div ref={rail.ref} className={cn(RAIL, "mt-8 sm:mt-10 lg:grid-cols-3")}>
        {PLANS.map((p, i) => {
          const featured = "featured" in p && p.featured;
          const yearPrice = p.price * PAID_MONTHS;
          const href = contactWhatsAppUrl(`¡Hola! Quiero probar Huella con el plan ${p.name} (${yearly ? "anual" : "mensual"}).`);
          const muted = featured ? "text-night-fg-2" : "text-ink-2";
          const priceMuted = featured ? "text-brand-fg/85" : "text-ink-2";
          return (
            <FadeIn
              key={p.name}
              delay={i * 0.08}
              className={cn(
                SLIDE,
                "flex flex-col rounded-[28px] p-2",
                featured ? "night-scope bg-night text-night-fg shadow-[0_30px_60px_-30px_rgb(15_23_42/0.6)]" : "glass",
              )}
            >
              <div className="px-5 pb-2 pt-5 sm:px-6 sm:pt-6">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-[22px] font-medium tracking-[-0.03em]">{p.name}</h3>
                  {featured && <span className="rounded-full bg-white/12 px-3 py-1 text-[12px] font-medium text-night-fg">El más elegido</span>}
                </div>
                <p className={cn("mt-2 min-h-[3em] text-[14.5px] leading-snug", muted)}>{p.for}</p>
              </div>
              {/* El precio en su propio panel de la paleta: tinte de marca, y la marca plena en el plan destacado */}
              <div className={cn("mx-1 mt-4 rounded-[22px] px-5 py-5 sm:px-6", featured ? "bg-brand text-brand-fg" : "bg-brand-100 text-ink")}>
                <p key={period} className="rise flex items-baseline gap-1.5 motion-reduce:animate-none">
                  <span className={cn("text-[15px] font-medium", priceMuted)}>USD</span>
                  <span className="display-num text-[56px] leading-none tracking-[-0.05em] tnum">{yearly ? yearPrice : p.price}</span>
                  <span className={cn("text-[15px]", priceMuted)}>{yearly ? "/ año" : "/ mes"}</span>
                </p>
                <p className={cn("mt-3 flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px]", priceMuted)}>
                  {yearly ? (
                    <>
                      <s className="tnum">USD {p.price * 12}</s>
                      <span className="rounded-full bg-ok-soft px-2.5 py-1 text-[12.5px] font-medium text-ok-ink">
                        Ahorrás USD {p.price * FREE_MONTHS}: {FREE_MONTHS} meses gratis
                      </span>
                    </>
                  ) : (
                    <span>
                      o USD <span className="tnum">{yearPrice}</span> al año, con {FREE_MONTHS} meses gratis
                    </span>
                  )}
                </p>
                <p className={cn("mt-1 text-[13px]", priceMuted)}>En pesos, al dólar oficial del día.</p>
              </div>
              <ul className={cn("mx-1 mt-2 flex-1 space-y-2.5 rounded-[22px] p-5 text-[14.5px]", featured ? "bg-white/[0.06]" : "bg-white/55")}>
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5">
                    <span className={cn("mt-px grid size-5 shrink-0 place-items-center rounded-full", featured ? "bg-night-fg text-night" : "bg-night text-night-fg")}>
                      <Check className="size-3" strokeWidth={3} aria-hidden />
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
              <div className="p-1 pt-2">
                {href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(buttonClass(featured ? "secondary" : "night", "lg", "h-12 w-full justify-between pl-5 pr-2"))}
                  >
                    Empezá la prueba gratis
                    <span className={cn("grid size-8 place-items-center rounded-full", featured ? "bg-night text-night-fg" : "bg-white text-ink")}>
                      <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
                    </span>
                  </a>
                ) : (
                  <Link href="/login" className={cn(buttonClass(featured ? "secondary" : "night", "lg", "h-12 w-full"))}>
                    Probá la demo
                  </Link>
                )}
              </div>
            </FadeIn>
          );
        })}
      </div>
      <CarouselDots className="mt-4 lg:hidden" labels={PLANS.map((p) => `Ver plan ${p.name}`)} active={rail.active} onSelect={rail.scrollTo} />
    </>
  );
}

/** Selector mensual / anual: un radiogroup con un "pulgar" que se desliza entre las dos opciones. */
function PeriodSwitch({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = PERIODS.findIndex((p) => p.value === value);

  function onKeyDown(e: KeyboardEvent) {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const next = (index + 1) % PERIODS.length;
    onChange(PERIODS[next].value);
    refs.current[next]?.focus();
  }

  return (
    <div className="mt-10 flex flex-wrap items-center justify-center gap-3 sm:mt-12">
      <div role="radiogroup" aria-label="Período de pago" onKeyDown={onKeyDown} className="glass relative grid h-12 grid-cols-2 rounded-full p-1">
        <span
          aria-hidden
          className={cn(
            "absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-night shadow-[0_6px_16px_-8px_rgb(15_23_42/0.6)]",
            "transition-transform duration-300 ease-snap motion-reduce:transition-none",
            index === 1 && "translate-x-full",
          )}
        />
        {PERIODS.map((p, i) => {
          const checked = p.value === value;
          return (
            <button
              key={p.value}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              onClick={() => onChange(p.value)}
              className={cn(
                "relative z-10 min-w-28 rounded-full px-5 text-[14.5px] font-medium transition-colors duration-200",
                checked ? "text-night-fg" : "text-ink-2 hover:text-ink",
              )}
            >
              {p.label}
            </button>
          );
        })}
      </div>
      <span className="inline-flex h-8 items-center rounded-full bg-ok-soft px-3 text-[13px] font-medium text-ok-ink">
        Anual: {FREE_MONTHS} meses gratis
      </span>
    </div>
  );
}
