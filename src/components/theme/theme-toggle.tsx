"use client";

import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/format";
import { useTheme } from "./theme";

/** Botón circular de tema: luna en claro, sol en oscuro. */
export function ThemeToggle({ className }: { className?: string }) {
  const { dark, toggle } = useTheme();
  const label = dark ? "Usar modo claro" : "Usar modo oscuro";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={cn(
        "pill-white grid size-10 shrink-0 place-items-center rounded-full text-ink-2 transition-[color,transform] duration-150 ease-snap hover:text-ink active:scale-[0.94]",
        className,
      )}
    >
      {/* El ícono depende de una preferencia que el servidor no conoce: se dibujan los dos y decide el CSS */}
      <Moon className="size-[18px] dark:hidden" strokeWidth={1.75} aria-hidden />
      <Sun className="hidden size-[18px] dark:block" strokeWidth={1.75} aria-hidden />
    </button>
  );
}
