import { PawPrint } from "lucide-react";
import { cn } from "@/lib/format";

/** Marca de producto (no de clínica): la huella dentro de un sello cálido. */
export function HuellaMark({ className }: { className?: string }) {
  return (
    <span className={cn("grid size-9 place-items-center rounded-[0.7rem] bg-brand text-brand-fg shadow-[inset_0_1px_0_oklch(1_0_0/0.18),var(--elev-sm)]", className)}>
      <PawPrint className="size-[18px]" strokeWidth={2.1} aria-hidden />
    </span>
  );
}

export function HuellaWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <HuellaMark />
      <span className="font-display text-[22px] font-semibold tracking-tight">Huella</span>
    </span>
  );
}
