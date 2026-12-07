import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { KENNEL_AREA_LABEL, type KennelArea } from "@/lib/constants";
import { addDays } from "@/lib/dates";
import { cn } from "@/lib/format";
import type { CalendarRow } from "@/server/services/stay-queries";

const DOW = ["D", "L", "M", "M", "J", "V", "S"];

/** Calendario de ocupación: jaulas en filas, días en columnas, cada estadía una barra. Las reservas van punteadas. */
export function StayCalendar({ rows, from, days }: { rows: CalendarRow[]; from: Date; days: number }) {
  const dates = Array.from({ length: days }, (_, i) => addDays(from, i));
  if (rows.length === 0)
    return <EmptyState className="glass rounded-card" icon={<CalendarDays strokeWidth={1.75} />} title="Todavía no hay jaulas" description="Cargá las jaulas y boxes en Configuración, pestaña Internación, para ver la ocupación acá." />;
  const cols = `minmax(7rem,9rem) repeat(${days}, minmax(2rem,1fr))`;
  return (
    <section aria-label="Calendario de ocupación">
      <p className="mb-3 px-1 text-[13px] text-ink-2">Próximas {days / 7} semanas. Las barras punteadas son reservas; las que no tienen salida prevista siguen abiertas.</p>
      <div className="overflow-x-auto rounded-card glass">
        <div className="grid min-w-[56rem]" style={{ gridTemplateColumns: cols }} role="table" aria-label="Ocupación por jaula">
          <div className="sticky left-0 z-10 border-b border-line bg-surface-solid px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3" role="columnheader">Jaula</div>
          {dates.map((d, i) => {
            const weekend = d.getUTCDay() === 0 || d.getUTCDay() === 6;
            return (
              <div key={i} role="columnheader" className={cn("border-b border-l border-line py-1.5 text-center", weekend && "bg-sunken/60")}>
                <span className="block text-[11px] uppercase text-ink-3">{DOW[d.getUTCDay()]}</span>
                <span className="tnum block text-[13px] font-semibold">{d.getUTCDate()}</span>
              </div>
            );
          })}
          {rows.map((r) => (
            <div key={r.kennelId ?? "loose"} className="contents" role="row">
              <div role="rowheader" className="sticky left-0 z-10 border-b border-line bg-surface-solid px-3 py-2.5">
                <span className="block truncate text-[13px] font-semibold">{r.name}</span>
                {r.area && <span className="block text-[11px] text-ink-3">{KENNEL_AREA_LABEL[r.area as KennelArea]}</span>}
              </div>
              <div className="relative border-b border-line" style={{ gridColumn: `2 / span ${days}` }} role="cell">
                <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${days}, 1fr)` }} aria-hidden>
                  {dates.map((d, i) => <div key={i} className={cn("border-l border-line", (d.getUTCDay() === 0 || d.getUTCDay() === 6) && "bg-sunken/60")} />)}
                </div>
                <div className="relative grid min-h-[3rem] content-center gap-y-1 py-1.5" style={{ gridTemplateColumns: `repeat(${days}, 1fr)` }}>
                  {r.bars.length === 0 && <span className="sr-only">Libre</span>}
                  {r.bars.map((b) => (
                    <Link
                      key={b.stayId}
                      href={`/panel/internacion/${b.stayId}`}
                      style={{ gridColumn: `${b.from + 1} / ${b.to + 2}` }}
                      title={`${b.petName}${b.status === "RESERVED" ? " (reserva)" : ""}${b.openEnded ? " · sin salida prevista" : ""}`}
                      className={cn(
                        "mx-0.5 truncate rounded-full px-2.5 py-1 text-[12px] font-semibold transition-opacity hover:opacity-80",
                        b.status === "RESERVED" ? "border border-dashed border-brand-600 bg-brand-100/50 text-brand-800" : b.kind === "HOSPITALIZATION" ? "bg-info-soft text-info-ink" : "bg-brand-100 text-brand-800",
                        b.openEnded && "rounded-r-none",
                      )}
                    >
                      {b.petName}{b.openEnded ? " →" : ""}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
