"use client";

import * as React from "react";
import { ClipboardCheck, FileText, HeartPulse, Scissors, Stethoscope, Syringe, Bug } from "lucide-react";
import { Button } from "@/components/ui/button";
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
}

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  VACCINE: Syringe,
  DEWORMING: Bug,
  CONSULT: Stethoscope,
  SURGERY: HeartPulse,
  GROOMING: Scissors,
  CHECKUP: ClipboardCheck,
  OTHER: FileText,
};

const INITIAL = 8;

/** `lg` agranda títulos, metadatos y notas (portal del dueño). `md` es el render del panel. */
export function EventTimeline({ items, size = "md" }: { items: TimelineItem[]; size?: "md" | "lg" }) {
  const lg = size === "lg";
  const [all, setAll] = React.useState(false);
  const shown = all ? items : items.slice(0, INITIAL);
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
                    className="z-10 grid size-9 place-items-center rounded-full ring-4 ring-paper"
                    style={{ background: `color-mix(in oklch, ${tint} 15%, white)`, color: `color-mix(in oklch, ${tint} 85%, black)` }}
                  >
                    <Icon className="size-[17px]" />
                  </span>
                  {i < shown.length - 1 && <span aria-hidden className="absolute top-9 -bottom-6 w-px bg-line" />}
                </div>
                <div className="min-w-0 flex-1 pb-1">
                  <div className="flex flex-wrap items-baseline gap-x-2.5">
                    <p className={cn("font-semibold leading-snug", lg && "text-[18px]")}>{e.typeName}</p>
                    {e.weightLabel && <span className={cn("tnum rounded-full bg-sunken px-2 py-0.5 font-medium text-ink-2", lg ? "text-[14px]" : "text-xs")}>{e.weightLabel}</span>}
                  </div>
                  <p className={cn("mt-0.5 text-ink-3", lg ? "text-[15px]" : "text-[13px]")}>
                    <span className="tnum">{e.dateLabel}</span> · {e.relative}
                    {e.staffName && <> · {e.staffName}</>}
                    {e.batch && <> · Lote <span className="tnum">{e.batch}</span></>}
                  </p>
                  {e.notes && <p className={cn("mt-1.5 max-w-prose leading-relaxed text-ink-2", lg ? "text-[16px]" : "text-sm")}>{e.notes}</p>}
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
