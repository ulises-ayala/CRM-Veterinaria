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
    <section aria-label="Lo próximo" className={cn("rounded-card bg-apricot-soft p-4 text-apricot-ink sm:p-5", className)}>
      <p className="text-[13px] font-semibold uppercase tracking-[0.08em]">Lo próximo</p>
      <div className="mt-3 flex items-center gap-4">
        <div className="w-16 shrink-0 text-center">
          <p className="display-num text-[40px] leading-none">{day}</p>
          <p className="mt-1 text-[13px] font-semibold uppercase tracking-[0.08em]">{month}</p>
        </div>
        <div className="min-w-0 flex-1 border-l border-apricot-ink/20 pl-4">
          <p className="text-[17px] font-semibold leading-snug text-ink">{kind === "appointment" ? "Turno" : title}</p>
          <p className="mt-0.5 text-[15px] leading-snug text-apricot-ink">{when}</p>
          {detail && <p className="mt-0.5 text-[15px] leading-snug text-ink-2">{detail}</p>}
        </div>
      </div>
      {bookHref && (
        <a href={bookHref} target="_blank" rel="noopener noreferrer" className={buttonClass("night", "lg", "mt-4 w-full")}>
          <MessageCircle className="size-4" aria-hidden /> {bookLabel ?? "Pedir turno"}
        </a>
      )}
    </section>
  );
}
