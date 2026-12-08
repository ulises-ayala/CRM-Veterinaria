import * as React from "react";
import { cn } from "@/lib/format";

/** Panel de vidrio (DESIGN.md §5): objetos y secciones. Canto blanco, sin sombra. */
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("glass rounded-card", className)} {...props} />;
}
