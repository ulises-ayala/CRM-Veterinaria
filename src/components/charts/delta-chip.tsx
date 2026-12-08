import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/format";

export type DeltaTone = "brand" | "money" | "onDark";

/**
 * Chip de variación: flecha + texto (nunca solo color).
 * `brand` = neutro/de marca (un peso que sube no es "bueno" ni "malo");
 * `money` = verde si sube, rojo si baja (los ingresos sí tienen un lado bueno);
 * `onDark` = como `money` pero sobre el bloque noche.
 */
export function DeltaChip({
  direction,
  children,
  tone = "brand",
  className,
}: {
  direction: "up" | "down" | "flat";
  children: React.ReactNode;
  tone?: DeltaTone;
  className?: string;
}) {
  const Icon = direction === "up" ? ArrowUpRight : direction === "down" ? ArrowDownRight : Minus;
  const palette =
    direction === "flat"
      ? tone === "onDark"
        ? "bg-white/10 text-night-fg-2"
        : "bg-sunken text-ink-2"
      : tone === "brand"
        ? "bg-brand-100 text-brand-800"
        : tone === "money"
          ? direction === "up"
            ? "bg-ok-soft text-ok-ink"
            : "bg-danger-soft text-danger-ink"
          : direction === "up"
            ? "bg-ok/20 text-[light-dark(oklch(0.86_0.12_155),oklch(0.4_0.1_158))]"
            : "bg-danger/25 text-[light-dark(oklch(0.86_0.09_27),oklch(0.45_0.14_32))]";
  return (
    <span className={cn("tnum inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12.5px] font-semibold leading-5", palette, className)}>
      <Icon className="size-3.5" aria-hidden strokeWidth={2.4} />
      {children}
    </span>
  );
}
