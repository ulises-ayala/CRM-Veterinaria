import * as React from "react";
import { cn, initials } from "@/lib/format";

export { SPECIES_ICON, SPECIES_TONE } from "./species";

export function PersonAvatar({ name, size = "md", className }: { name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const sz = { sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-14 text-lg" }[size];
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-brand-100 font-semibold tracking-tight text-brand-800",
        sz,
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
