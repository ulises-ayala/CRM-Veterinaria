import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/format";

/** Progreso del alta guiada. `current` es el índice (0-based) del paso activo. */
export function Stepper({
  steps,
  current,
  onStepClick,
  className,
}: {
  steps: string[];
  current: number;
  /** Si se pasa, los pasos ya completados son clickeables para volver */
  onStepClick?: (index: number) => void;
  className?: string;
}) {
  return (
    <ol className={cn("flex items-center gap-2", className)} aria-label="Pasos">
      {steps.map((label, i) => {
        const done = i < current;
        const active = i === current;
        const inner = (
          <>
            <span
              className={cn(
                "tnum grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold transition-colors duration-200",
                done && "bg-ok-soft text-ok-ink",
                active && "bg-night text-night-fg",
                !done && !active && "bg-sunken text-ink-3",
              )}
            >
              {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
            </span>
            <span className={cn("hidden text-[13px] font-medium sm:inline", active ? "text-ink" : "text-ink-3")}>{label}</span>
          </>
        );
        return (
          <li key={label} className="flex items-center gap-2" aria-current={active ? "step" : undefined}>
            {done && onStepClick ? (
              <button type="button" onClick={() => onStepClick(i)} className="flex items-center gap-2 rounded-md active:scale-[0.97]">
                {inner}
              </button>
            ) : (
              <span className="flex items-center gap-2">{inner}</span>
            )}
            {i < steps.length - 1 && <span aria-hidden className={cn("h-px w-6 sm:w-10", done ? "bg-ok/50" : "bg-line-strong")} />}
          </li>
        );
      })}
    </ol>
  );
}
