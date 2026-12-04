import * as React from "react";
import { cn } from "@/lib/format";

/** Card de agrupación del inicio: título display + detalle + acción a la derecha. */
export function HomeCard({
  title,
  meta,
  action,
  className,
  children,
  ...rest
}: {
  title: string;
  meta?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLElement>, "title">) {
  return (
    <section {...rest} className={cn("rounded-card border border-line bg-surface p-5 sm:p-6", className)}>
      <header className="mb-4 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <h2 className="whitespace-nowrap text-[20px] leading-tight sm:text-[22px]">{title}</h2>
          {meta && <span className="shrink-0 text-[13px] text-ink-3 max-sm:hidden">{meta}</span>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      {children}
    </section>
  );
}
