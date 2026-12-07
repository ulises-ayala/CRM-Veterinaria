import { Bell, CalendarDays, LayoutDashboard, PawPrint, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PetPhoto } from "@/components/ui/pet-photo";
import { readableOn } from "@/lib/format";

/**
 * Vista previa en vivo: redefine --brand en un contenedor `.brand-scope`, así la escala derivada
 * (brand-50…800 y el acero del degradé) se recalcula solo ahí y los componentes reales (Button, Badge)
 * se ven como en el panel: sidebar de vidrio con la selección en tinta, y la marca en el acento y los datos.
 */
export function BrandPreview({ color, name, logoUrl }: { color: string; name: string; logoUrl: string | null }) {
  const valid = /^#[0-9a-f]{6}$/i.test(color);
  const c = valid ? color : "#4aa3e8";
  return (
    <div
      className="brand-scope overflow-hidden rounded-card border border-edge"
      style={{
        ["--brand" as string]: c,
        ["--brand-fg" as string]: readableOn(c),
        backgroundColor: "var(--bg)",
        backgroundImage: "linear-gradient(180deg, var(--bg-top) 0px, var(--bg-mid) 120px, var(--bg) 300px)",
      }}
      role="img"
      aria-label={`Vista previa de la marca de ${name || "tu veterinaria"}`}
    >
      <div className="grid grid-cols-[124px_minmax(0,1fr)] gap-2.5 p-2.5 sm:grid-cols-[148px_minmax(0,1fr)]" aria-hidden>
        <div className="glass-strong rounded-[18px] p-2.5">
          <div className="mb-4 flex items-center gap-2 px-1 pt-1">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="size-8 rounded-full object-cover" />
            ) : (
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-brand-fg"><PawPrint className="size-4" strokeWidth={2.1} /></span>
            )}
            <span className="line-clamp-2 text-[12.5px] font-semibold leading-tight">{name || "Tu veterinaria"}</span>
          </div>
          <div className="space-y-0.5 text-[12px] font-medium">
            <div className="flex h-8 items-center gap-2 rounded-full bg-night px-2.5 text-night-fg"><LayoutDashboard className="size-3.5" strokeWidth={1.75} /> Inicio</div>
            <div className="flex h-8 items-center gap-2 px-2.5 text-ink-2"><Users className="size-3.5" strokeWidth={1.75} /> Dueños</div>
            <div className="flex h-8 items-center gap-2 px-2.5 text-ink-2"><CalendarDays className="size-3.5" strokeWidth={1.75} /> Agenda</div>
            <div className="flex h-8 items-center gap-2 px-2.5 text-ink-2"><Bell className="size-3.5" strokeWidth={1.75} /> Recordatorios</div>
          </div>
        </div>
        <div className="min-w-0 space-y-3 px-1.5 py-2">
          <div>
            <p className="text-[22px] font-medium leading-tight tracking-[-0.02em]">Buen día</p>
            <p className="text-xs text-ink-2">Hoy tenés 6 turnos</p>
          </div>
          <div className="glass-accent flex flex-wrap items-center gap-2 rounded-[16px] p-2">
            <PetPhoto species="DOG" photoUrl="/images/pets/luna.webp" size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold">Luna</p>
              <p className="truncate text-xs text-ink-2">Vacunación · 10:30</p>
            </div>
            <Badge tone="brand">Agendado</Badge>
          </div>
          <div className="glass space-y-3 rounded-[16px] p-3">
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
    </div>
  );
}
