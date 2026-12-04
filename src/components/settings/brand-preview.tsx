import { Bell, CalendarDays, LayoutDashboard, PawPrint, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PetPhoto } from "@/components/ui/pet-photo";
import { readableOn } from "@/lib/format";

/**
 * Vista previa en vivo: redefine --brand en un contenedor `.brand-scope`, así la escala derivada
 * (brand-50…800) se recalcula solo ahí y los componentes reales (Button, Badge) se ven como en el panel:
 * sidebar `night` con el ítem activo en marca, y contenido sobre papel.
 */
export function BrandPreview({ color, name, logoUrl }: { color: string; name: string; logoUrl: string | null }) {
  const valid = /^#[0-9a-f]{6}$/i.test(color);
  const c = valid ? color : "#4aa3e8";
  return (
    <div
      className="brand-scope overflow-hidden rounded-card border border-line bg-paper"
      style={{ ["--brand" as string]: c, ["--brand-fg" as string]: readableOn(c) }}
      role="img"
      aria-label={`Vista previa de la marca de ${name || "tu veterinaria"}`}
    >
      <div className="grid grid-cols-[120px_minmax(0,1fr)] sm:grid-cols-[148px_minmax(0,1fr)]" aria-hidden>
        <div className="night-scope bg-night p-3 text-night-fg">
          <div className="mb-4 flex items-center gap-2 px-1">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="size-8 rounded-[0.6rem] object-cover" />
            ) : (
              <span className="grid size-8 shrink-0 place-items-center rounded-[0.6rem] bg-brand text-brand-fg"><PawPrint className="size-4" strokeWidth={2.1} /></span>
            )}
            <span className="line-clamp-2 font-display text-[12.5px] font-semibold leading-tight">{name || "Tu veterinaria"}</span>
          </div>
          <div className="space-y-0.5 text-[12px] font-medium">
            <div className="flex h-8 items-center gap-2 rounded-control bg-brand px-2.5 text-brand-fg"><LayoutDashboard className="size-3.5" /> Inicio</div>
            <div className="flex h-8 items-center gap-2 px-2.5 text-night-fg-2"><Users className="size-3.5" /> Dueños</div>
            <div className="flex h-8 items-center gap-2 px-2.5 text-night-fg-2"><CalendarDays className="size-3.5" /> Agenda</div>
            <div className="flex h-8 items-center gap-2 px-2.5 text-night-fg-2"><Bell className="size-3.5" /> Recordatorios</div>
          </div>
        </div>
        <div className="min-w-0 space-y-4 p-4">
          <div>
            <p className="font-display text-xl font-semibold leading-tight">Buen día</p>
            <p className="text-xs text-ink-3">Hoy tenés 6 turnos</p>
          </div>
          <div className="flex items-center gap-2.5 rounded-control border border-line bg-surface p-2">
            <PetPhoto species="DOG" photoUrl="/images/pets/luna.webp" size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold">Luna</p>
              <p className="truncate text-xs text-ink-3">Vacunación · 10:30</p>
            </div>
            <Badge tone="brand">Agendado</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" tabIndex={-1}>Registrar evento</Button>
            <Button size="sm" variant="soft" tabIndex={-1}>Ver ficha</Button>
          </div>
          <p className="text-[12.5px] text-ink-2">
            Los enlaces usan <span className="font-semibold text-brand-700">este color</span>. El resto queda neutro.
          </p>
        </div>
      </div>
    </div>
  );
}
