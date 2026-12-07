import * as React from "react";

/**
 * Encabezado de página v3: título grande y liviano, con una segunda parte opcional en gris
 * ("Mascotas **· 128 activas**"). Va sobre el degradé: el texto secundario usa `ink-2` (contraste AA sobre acero).
 */
export function PageHeader({
  title,
  titleMuted,
  description,
  eyebrow,
  actions,
}: {
  title: string;
  /** Segunda parte del título, en gris. */
  titleMuted?: React.ReactNode;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-2">{eyebrow}</p>}
        <h1 className="text-[40px] leading-[1.02] sm:text-[52px]">
          {title}
          {titleMuted && <span className="text-ink-3"> {titleMuted}</span>}
        </h1>
        {description && <p className="mt-3 max-w-xl text-[15px] text-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  );
}
