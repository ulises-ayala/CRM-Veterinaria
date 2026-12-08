import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { contactWhatsAppUrl } from "@/lib/contact";
import { cn } from "@/lib/format";
import { FadeIn } from "./bits/fade-in";
import { Container, Sheet, SheetHeader } from "./sheet";

/**
 * Planes mensuales (precio de referencia en dólares). Para cambiar precios o lo que incluye cada plan,
 * se edita solo esta lista.
 */
const PLANS = [
  {
    name: "Consultorio",
    price: 29,
    for: "Para el veterinario que atiende solo o con una persona en el mostrador.",
    features: ["Hasta 2 usuarios", "Fichas, historia clínica y vacunas", "Recordatorios y avisos por WhatsApp", "Agenda y sala de espera", "Portal para los dueños"],
  },
  {
    name: "Clínica",
    price: 59,
    featured: true,
    for: "Para la clínica con mostrador, internación y petshop.",
    features: ["Hasta 6 usuarios", "Todo lo de Consultorio", "Internación y guardería", "Punto de venta, inventario y compras", "Caja y cuentas corrientes", "Estadísticas y reportes"],
  },
  {
    name: "Centro",
    price: 99,
    for: "Para equipos grandes que quieren arrancar acompañados.",
    features: ["Usuarios ilimitados", "Todo lo de Clínica", "Cargamos tus datos desde Excel", "Capacitación para tu equipo", "Soporte prioritario por WhatsApp"],
  },
] as const;

const NOTES = ["30 días gratis, sin tarjeta", "Pagando el año, 2 meses de regalo", "Sin permanencia: cancelás cuando quieras"];

export function Pricing() {
  return (
    <Sheet id="planes" labelledBy="planes-titulo">
      <Container>
        <SheetHeader id="planes-titulo" eyebrow="Planes" title="Un precio por mes," muted="sin sorpresas." center>
          Elegí según el tamaño de tu equipo. Todos los planes incluyen actualizaciones, copias de seguridad y soporte.
        </SheetHeader>

        <div className="mt-12 grid grid-cols-1 gap-3 sm:mt-16 lg:grid-cols-3">
          {PLANS.map((p, i) => {
            const featured = "featured" in p && p.featured;
            const href = contactWhatsAppUrl(`¡Hola! Quiero probar Huella con el plan ${p.name}.`);
            return (
              <FadeIn
                key={p.name}
                delay={i * 0.08}
                className={cn(
                  "flex flex-col rounded-[28px] p-2",
                  featured ? "night-scope bg-night text-night-fg shadow-[0_30px_60px_-30px_rgb(15_23_42/0.6)]" : "glass",
                )}
              >
                <div className="px-5 pb-2 pt-5 sm:px-6 sm:pt-6">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-[22px] font-medium tracking-[-0.03em]">{p.name}</h3>
                    {featured && <span className="rounded-full bg-white/12 px-3 py-1 text-[12px] font-medium text-night-fg">El más elegido</span>}
                  </div>
                  <p className={cn("mt-2 min-h-[3em] text-[14.5px] leading-snug", featured ? "text-night-fg-2" : "text-ink-2")}>{p.for}</p>
                  <p className="mt-6 flex items-baseline gap-1.5">
                    <span className={cn("text-[15px] font-medium", featured ? "text-night-fg-2" : "text-ink-2")}>USD</span>
                    <span className="display-num text-[56px] leading-none tracking-[-0.05em] tnum">{p.price}</span>
                    <span className={cn("text-[15px]", featured ? "text-night-fg-2" : "text-ink-2")}>/ mes</span>
                  </p>
                </div>
                <ul className={cn("mx-1 mt-5 flex-1 space-y-2.5 rounded-[22px] p-5 text-[14.5px]", featured ? "bg-white/[0.06]" : "bg-white/55")}>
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

        <ul className="mt-8 flex flex-wrap justify-center gap-2">
          {NOTES.map((n) => (
            <li key={n} className="pill-white inline-flex h-9 items-center gap-2 rounded-full pl-1.5 pr-3.5 text-[13.5px] font-medium text-ink-2">
              <span className="grid size-6 place-items-center rounded-full bg-night text-night-fg"><Check className="size-3" strokeWidth={3} aria-hidden /></span>
              {n}
            </li>
          ))}
        </ul>
        <p className="mt-5 text-center text-[13px] text-ink-3">Precios de referencia en dólares, se abonan en pesos. No incluye facturación electrónica.</p>
      </Container>
    </Sheet>
  );
}
