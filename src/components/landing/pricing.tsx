import { Check } from "lucide-react";
import { PlanCompare } from "./plan-compare";
import { PricingPlans } from "./pricing-plans";
import { Container, Sheet, SheetHeader } from "./sheet";

const NOTES = ["1 mes gratis, sin tarjeta", "Sin permanencia: cancelás cuando quieras", "Pagás en pesos"];

export function Pricing() {
  // Sección negra en los dos modos (mismo negro que el footer). Lo que va sobre el negro usa los tokens oscuros
  // (subárbol `.dark`); las tarjetas no: conservan sus colores (ver `.glass-solid` en landing.css).
  return (
    <Sheet id="planes" labelledBy="planes-titulo" className="bg-[oklch(0.13_0.005_250)]">
      <Container>
        <div className="dark">
          <SheetHeader id="planes-titulo" eyebrow="Planes" title="Un precio claro," muted="sin sorpresas." center>
            Elegí según el tamaño de tu equipo. Todos los planes incluyen actualizaciones, copias de seguridad, soporte y ayuda para migrar tus datos.
          </SheetHeader>
        </div>

        <PricingPlans />

        <div className="dark">
          <ul className="mt-8 flex flex-wrap justify-center gap-2">
            {NOTES.map((n) => (
              <li key={n} className="pill-white inline-flex h-9 items-center gap-2 rounded-full pl-1.5 pr-3.5 text-[13.5px] font-medium text-ink-2">
                <span className="grid size-6 place-items-center rounded-full bg-night text-night-fg"><Check className="size-3" strokeWidth={3} aria-hidden /></span>
                {n}
              </li>
            ))}
          </ul>
          <PlanCompare />
          <p className="mt-6 text-center text-[13px] text-ink-3">
            Precios de referencia en dólares. Se abonan en pesos al tipo de cambio oficial del día de pago. No incluye facturación electrónica.
          </p>
        </div>
      </Container>
    </Sheet>
  );
}
