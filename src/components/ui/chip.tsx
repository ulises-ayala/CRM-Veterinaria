"use client";

import * as React from "react";
import { chipClass } from "./chip-class";

export { chipClass };

/** Píldora seleccionable (filtros, opciones múltiples). `selected` → aria-pressed. */
export const Chip = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }
>(function Chip({ selected, className, type = "button", children, ...props }, ref) {
  return (
    <button ref={ref} type={type} aria-pressed={selected} className={chipClass(selected, className)} {...props}>
      {children}
    </button>
  );
});
