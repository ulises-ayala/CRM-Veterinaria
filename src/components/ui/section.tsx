import * as React from "react";
import { cn } from "@/lib/format";

/** Bloque sin caja: eyebrow/título + filete + contenido. Reemplaza a la card-por-sección. */
export function Section({
  title,
  eyebrow,
  description,
  action,
  as: Heading = "h2",
  rule = true,
  className,
  children,
}: {
  title?: React.ReactNode;
  eyebrow?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  as?: "h2" | "h3";
  /** Filete inferior bajo el encabezado */
  rule?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const hasHead = title || eyebrow || action;
  return (
    <section className={cn(className)}>
      {hasHead && (
        <header className={cn("mb-4 flex items-end justify-between gap-4", rule && "border-b border-line pb-3")}>
          <div className="min-w-0">
            {eyebrow && (
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">{eyebrow}</p>
            )}
            {title && <Heading className="text-[22px] leading-tight">{title}</Heading>}
            {description && <p className="mt-1 text-[13px] text-ink-3">{description}</p>}
          </div>
          {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
