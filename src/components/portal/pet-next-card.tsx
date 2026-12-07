import * as React from "react";
import { MessageCircle } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/format";

/**
 * "Lo próximo": una sola tarjeta destacada con el turno (o, si no hay, el recordatorio más
 * cercano). Bloque de fecha a la izquierda, título y cuándo a la derecha.
 */
export function PetNextCard({
  kind,
  day,
  month,
  title,
  when,
  detail,
  bookHref,
  bookLabel,
  className,
}: {
  kind: "appointment" | "reminder";
  day: string;
  month: string;
  title: string;
  when: string;
  detail?: string | null;
  bookHref?: string | null;
  bookLabel?: string;
  className?: string;
}) {
  return (
    <section aria-label="Lo próximo" className={cn("glass-accent rounded-[28px] p-2", className)}>
      <p className="px-3 pt-2 text-[13px] font-medium text-ink-2">Lo próximo</p>
      <div className="mt-2 flex items-center gap-4 p-2">
        <div className="grid size-[76px] shrink-0 place-content-center rounded-[22px] bg-white/80 text-center">
          <p className="display-num text-[34px] leading-none text-ink">{day}</p>
          <p className="mt-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-2">{month}</p>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[19px] font-semibold leading-snug tracking-[-0.01em] text-ink">{kind === "appointment" ? "Turno" : title}</p>
          <p className="mt-0.5 text-[15px] leading-snug text-ink">{when}</p>
          {detail && <p className="mt-0.5 text-[15px] leading-snug text-ink-2">{detail}</p>}
        </div>
      </div>
      {bookHref && (
        <a href={bookHref} target="_blank" rel="noopener noreferrer" className={buttonClass("night", "lg", "mt-2 h-14 w-full text-[16px]")}>
          <MessageCircle className="size-[18px]" strokeWidth={1.75} aria-hidden /> {bookLabel ?? "Pedir turno"}
        </a>
      )}
    </section>
  );
}
