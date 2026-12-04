"use client";

import * as React from "react";
import { cn } from "@/lib/format";

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

/** Elección única con píldoras (radiogroup con flechas). Más rápido de tocar que un select. */
export function ChoiceChips<T extends string>({
  label,
  value,
  onChange,
  options,
  invalid,
}: {
  label: string;
  value: T | "";
  onChange: (v: T) => void;
  options: ChoiceOption<T>[];
  invalid?: boolean;
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const hasValue = options.some((o) => o.value === value);

  function onKeyDown(e: React.KeyboardEvent) {
    const idx = options.findIndex((o) => o.value === value);
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (idx + 1) % options.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (idx - 1 + options.length) % options.length;
    if (next < 0) return;
    e.preventDefault();
    onChange(options[next].value);
    refs.current[next]?.focus();
  }

  return (
    <div role="radiogroup" aria-label={label} aria-invalid={invalid || undefined} onKeyDown={onKeyDown} className="flex flex-wrap gap-1.5">
      {options.map((o, i) => {
        const on = o.value === value;
        const Icon = o.icon;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (!hasValue && i === 0) ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13.5px] font-medium",
              "transition-[transform,background-color,color] duration-150 ease-snap active:scale-[0.97]",
              on ? "bg-night text-night-fg" : "bg-sunken text-ink-2 hover:bg-line hover:text-ink",
            )}
          >
            {Icon && <Icon className="size-3.5" aria-hidden />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
