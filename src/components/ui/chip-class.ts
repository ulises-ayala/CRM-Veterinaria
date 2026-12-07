import { cn } from "@/lib/format";

/** Clases de una píldora seleccionable; sirve también para `<Link>` (filtros por URL). */
export function chipClass(selected?: boolean, extra?: string) {
  return cn(
    "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium",
    "transition-[transform,background-color,color] duration-150 ease-snap active:scale-[0.97]",
    selected ? "bg-night text-night-fg" : "border border-edge bg-white/55 text-ink-2 hover:bg-white hover:text-ink",
    extra,
  );
}
