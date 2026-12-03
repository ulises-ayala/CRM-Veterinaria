import { Bell, CalendarDays, LayoutDashboard, PawPrint } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { readableOn } from "@/lib/format";

/**
 * Vista previa en vivo: redefine --brand en un contenedor `.brand-scope`, así la escala derivada
 * (brand-50…800) se recalcula solo ahí y los componentes reales (Button, Badge) se ven como en el panel.
 */
export function BrandPreview({ color, name, logoUrl }: { color: string; name: string; logoUrl: string | null }) {
  const valid = /^#[0-9a-f]{6}$/i.test(color);
  const c = valid ? color : "#4aa3e8";
  return (
    <div
      className="brand-scope overflow-hidden rounded-card border border-line bg-paper"
      style={{ ["--brand" as string]: c, ["--brand-fg" as string]: readableOn(c) }}
      aria-label="Vista previa de la marca"
    >
      <div className="grid sm:grid-cols-[168px_1fr]">
        <div className="border-b border-line bg-sunken/70 p-3 sm:border-b-0 sm:border-r" aria-hidden>
          <div className="mb-3 flex items-center gap-2 px-1">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="size-8 rounded-[0.6rem] object-cover" />
            ) : (
              <span className="grid size-8 shrink-0 place-items-center rounded-[0.6rem] bg-brand text-brand-fg"><PawPrint className="size-4" strokeWidth={2.1} /></span>
            )}
            <span className="line-clamp-2 font-display text-[13px] font-semibold leading-tight">{name || "Tu veterinaria"}</span>
          </div>
          <div className="space-y-1 text-[12.5px] font-medium">
            <div className="flex h-8 items-center gap-2 rounded-[0.55rem] bg-surface px-2.5 text-ink shadow-sm"><LayoutDashboard className="size-4 text-brand" /> Inicio</div>
            <div className="flex h-8 items-center gap-2 px-2.5 text-ink-2"><CalendarDays className="size-4 text-ink-3" /> Agenda</div>
            <div className="flex h-8 items-center gap-2 px-2.5 text-ink-2"><Bell className="size-4 text-ink-3" /> Recordatorios</div>
          </div>
        </div>
        <div className="space-y-4 p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button size="sm" tabIndex={-1}>Registrar evento</Button>
            <Button size="sm" variant="soft" tabIndex={-1}>Ver ficha</Button>
            <Badge tone="brand" dot>Al día</Badge>
            <Badge tone="danger">Vencido</Badge>
          </div>
          <div className="rounded-control border border-brand bg-surface px-3.5 py-2 text-sm shadow-xs ring-4 ring-brand/15">
            Así se ve un campo con foco
          </div>
          <p className="text-[13px] text-ink-2">
            Los enlaces y detalles usan <span className="font-semibold text-brand-700">este color</span>. El resto de la pantalla queda neutro.
          </p>
        </div>
      </div>
    </div>
  );
}
