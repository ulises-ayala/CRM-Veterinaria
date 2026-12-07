import { PawPrint } from "lucide-react";
import { cn } from "@/lib/format";

/** Marca de producto (no de clínica): la huella dentro de un círculo de tinta. */
export function HuellaMark({ className }: { className?: string }) {
  return (
    <span className={cn("grid size-9 place-items-center rounded-full bg-night text-night-fg", className)}>
      <PawPrint className="size-[18px]" strokeWidth={2.1} aria-hidden />
    </span>
  );
}

export function HuellaWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <HuellaMark />
      <span className="font-display text-[22px] font-medium">Huella</span>
    </span>
  );
}
