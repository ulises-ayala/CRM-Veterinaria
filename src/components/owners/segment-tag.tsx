import { cn } from "@/lib/format";

/** Etiqueta de segmento: punto de color + nombre, con fondo tenue del mismo color. */
export function SegmentTag({ name, color, className }: { name: string; color: string; className?: string }) {
  return (
    <span
      className={cn("inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium text-ink", className)}
      style={{ background: `color-mix(in oklch, ${color} 16%, white)` }}
    >
      <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: color }} />
      <span className="truncate">{name}</span>
    </span>
  );
}
