"use client";

import * as React from "react";
import { cn } from "@/lib/format";

export interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
  disabled?: boolean;
}

/**
 * Control segmentado (radiogroup): sexo, Día/Semana, etc. Flechas para moverse.
 * Con `name` emite un input hidden para usarlo en <form>.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  name,
  label,
  size = "md",
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: SegmentedOption<T>[];
  name?: string;
  label?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const enabled = options.filter((o) => !o.disabled);
  const hasValue = options.some((o) => o.value === value);

  function onKeyDown(e: React.KeyboardEvent) {
    const idx = enabled.findIndex((o) => o.value === value);
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (idx + 1) % enabled.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (idx - 1 + enabled.length) % enabled.length;
    if (next < 0) return;
    e.preventDefault();
    const target = enabled[next];
    onChange(target.value);
    refs.current[options.indexOf(target)]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn("inline-flex gap-0.5 rounded-full border border-edge bg-white/40 p-1", className)}
    >
      {name && <input type="hidden" name={name} value={value} />}
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={o.disabled}
            tabIndex={on || (!hasValue && i === 0) ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium",
              "transition-[background-color,color,transform] duration-150 ease-snap active:scale-[0.97] disabled:opacity-50",
              size === "sm" ? "h-7 px-3 text-[13px]" : "h-8 px-4 text-sm",
              on ? "bg-night text-night-fg" : "text-ink-2 hover:bg-white/70 hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
