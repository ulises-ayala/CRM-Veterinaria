"use client";

import * as React from "react";
import { ClipboardCheck, FileText, HeartPulse, Microscope, Scissors, Stethoscope, Syringe, Bug } from "lucide-react";
import { EventStaffTools, type EventOrderInfo } from "@/components/events/event-staff-tools";
import { Highlight } from "@/components/events/highlight";
import type { AttachmentItem } from "@/components/attachments/attachment-gallery";
import { Button } from "@/components/ui/button";
import type { PosProduct } from "@/server/services/catalog";
import { cn } from "@/lib/format";

export interface TimelineItem {
  id: string;
  typeName: string;
  category: string;
  color: string | null;
  dateLabel: string; // dd/MM/yyyy
  day: string; // "12"
  monthLabel: string; // "mar"
  year: number;
  relative: string;
  notes: string | null;
  batch: string | null;
  weightLabel: string | null;
  staffName: string | null;
  /** Adjuntos (solo se muestran en el panel). */
  attachments?: AttachmentItem[];
  /** Comanda de la atención (solo panel). */
  order?: EventOrderInfo | null;
}

const ICONS: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  VACCINE: Syringe,
  DEWORMING: Bug,
  CONSULT: Stethoscope,
  SURGERY: HeartPulse,
  GROOMING: Scissors,
  CHECKUP: ClipboardCheck,
  STUDY: Microscope,
  OTHER: FileText,
};

const INITIAL = 8;

/** `lg` agranda títulos, metadatos y notas (portal del dueño). `md` es el render del panel. */
export function EventTimeline({
  items,
  size = "md",
  staff,
  highlight,
}: {
  items: TimelineItem[];
  size?: "md" | "lg";
  /** Panel: habilita adjuntar, editar y (según rol) borrar adjuntos. */
  staff?: { canDelete: boolean; catalog?: PosProduct[] };
  /** Término buscado: marca coincidencias y muestra todo el historial. */
  highlight?: string;
}) {
  const lg = size === "lg";
  const [all, setAll] = React.useState(false);
  const shown = all || highlight ? items : items.slice(0, INITIAL);
  let lastYear: number | null = null;

  return (
    <div>
      <ol className="relative">
        {shown.map((e, i) => {
          const Icon = ICONS[e.category] ?? FileText;
          const showYear = e.year !== lastYear;
          lastYear = e.year;
          const tint = e.color ?? "var(--brand)";
          return (
            <React.Fragment key={e.id}>
              {showYear && (
                <li aria-hidden className={cn("tnum mb-3 ml-[4.5rem] text-xs font-semibold uppercase tracking-wider text-ink-3", i > 0 && "mt-4")}>
                  {e.year}
                </li>
              )}
              <li className="group relative flex gap-4 pb-6 last:pb-0">
                <div className={cn("shrink-0 pt-1 text-right", lg ? "w-11" : "w-10")}>
                  <span className={cn("tnum block font-semibold leading-none", lg ? "text-[20px]" : "text-[17px]")}>{e.day}</span>
                  <span className={cn("mt-1 block uppercase tracking-wide text-ink-3", lg ? "text-[12px]" : "text-[11px]")}>{e.monthLabel}</span>
                </div>
                <div className="relative flex flex-col items-center">
                  <span
                    className="z-10 grid size-9 place-items-center rounded-full ring-4 ring-surface-solid"
                    style={{ background: `color-mix(in oklch, ${tint} 15%, white)`, color: `color-mix(in oklch, ${tint} 85%, black)` }}
                  >
                    <Icon className="size-[17px]" strokeWidth={1.75} />
                  </span>
                  {i < shown.length - 1 && <span aria-hidden className="absolute top-9 -bottom-6 w-px bg-line" />}
                </div>
                <div className="min-w-0 flex-1 pb-1">
                  {staff ? (
                    <EventStaffTools
                      eventId={e.id}
                      typeName={e.typeName}
                      notes={e.notes}
                      batch={e.batch}
                      showBatch={e.category === "VACCINE"}
                      attachments={e.attachments ?? []}
                      canDelete={staff.canDelete}
                      highlight={highlight}
                      catalog={staff.catalog}
                      order={e.order}
                    >
                  <div className="flex flex-wrap items-baseline gap-x-2.5">
                    <p className={cn("font-semibold leading-snug", lg && "text-[18px]")}><Highlight text={e.typeName} term={highlight} /></p>
                    {e.weightLabel && <span className={cn("tnum rounded-full bg-sunken px-2 py-0.5 font-medium text-ink-2", lg ? "text-[14px]" : "text-xs")}>{e.weightLabel}</span>}
                  </div>
                  <p className={cn("mt-0.5 text-ink-3", lg ? "text-[15px]" : "text-[13px]")}>
                    <span className="tnum">{e.dateLabel}</span> · {e.relative}
                    {e.staffName && <> · <Highlight text={e.staffName} term={highlight} /></>}
                    {e.batch && <> · Lote <span className="tnum"><Highlight text={e.batch} term={highlight} /></span></>}
                  </p>
                  {e.notes && <p className={cn("mt-1.5 max-w-prose whitespace-pre-line leading-relaxed text-ink-2", lg ? "text-[16px]" : "text-sm")}><Highlight text={e.notes} term={highlight} /></p>}
                    </EventStaffTools>
                  ) : (
                    <>
                  <div className="flex flex-wrap items-baseline gap-x-2.5">
                    <p className={cn("font-semibold leading-snug", lg && "text-[18px]")}><Highlight text={e.typeName} term={highlight} /></p>
                    {e.weightLabel && <span className={cn("tnum rounded-full bg-sunken px-2 py-0.5 font-medium text-ink-2", lg ? "text-[14px]" : "text-xs")}>{e.weightLabel}</span>}
                  </div>
                  <p className={cn("mt-0.5 text-ink-3", lg ? "text-[15px]" : "text-[13px]")}>
                    <span className="tnum">{e.dateLabel}</span> · {e.relative}
                    {e.staffName && <> · <Highlight text={e.staffName} term={highlight} /></>}
                    {e.batch && <> · Lote <span className="tnum"><Highlight text={e.batch} term={highlight} /></span></>}
                  </p>
                  {e.notes && <p className={cn("mt-1.5 max-w-prose whitespace-pre-line leading-relaxed text-ink-2", lg ? "text-[16px]" : "text-sm")}><Highlight text={e.notes} term={highlight} /></p>}
                    </>
                  )}
                </div>
              </li>
            </React.Fragment>
          );
        })}
      </ol>
      {items.length > INITIAL && (
        <div className="mt-5 flex justify-center">
          <Button variant="secondary" size="sm" onClick={() => setAll((v) => !v)}>
            {all ? "Mostrar menos" : `Ver ${items.length - INITIAL} eventos más`}
          </Button>
        </div>
      )}
    </div>
  );
}
