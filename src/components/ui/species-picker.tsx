"use client";

import * as React from "react";
import Image from "next/image";
import { PawPrint } from "lucide-react";
import { cn } from "@/lib/format";
import { SPECIES, SPECIES_LABEL, type Species } from "@/lib/constants";
import { SPECIES_ICON, speciesTone } from "./species";

/**
 * Tiles grandes por especie (radiogroup accesible, flechas + Tab). Imagen opcional por especie
 * (`imageFor`, p. ej. de src/lib/assets.ts); sin imagen → ícono sobre el tono de la especie.
 */
export function SpeciesPicker({
  value,
  onChange,
  imageFor,
  name,
  label = "Especie",
  className,
}: {
  value: string | null | undefined;
  onChange: (v: Species) => void;
  imageFor?: (species: Species) => string | null | undefined;
  name?: string;
  label?: string;
  className?: string;
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const current = SPECIES.findIndex((s) => s === value);

  function onKeyDown(e: React.KeyboardEvent) {
    const i = current < 0 ? 0 : current;
    let n = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % SPECIES.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i - 1 + SPECIES.length) % SPECIES.length;
    if (n < 0) return;
    e.preventDefault();
    onChange(SPECIES[n]);
    refs.current[n]?.focus();
  }

  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className={cn("grid grid-cols-3 gap-2.5 sm:grid-cols-4", className)}>
      {name && <input type="hidden" name={name} value={value ?? ""} />}
      {SPECIES.map((s, i) => {
        const on = s === value;
        const Icon = SPECIES_ICON[s] ?? PawPrint;
        const img = imageFor?.(s);
        return (
          <button
            key={s}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (current < 0 && i === 0) ? 0 : -1}
            onClick={() => onChange(s)}
            className={cn(
              "group flex flex-col items-stretch gap-2 rounded-card border bg-surface p-2 text-center",
              "transition-[transform,border-color,background-color] duration-150 ease-snap active:scale-[0.97]",
              on ? "border-night bg-brand-50 outline outline-2 -outline-offset-1 outline-night" : "border-line hover:border-line-strong",
            )}
          >
            <span className={cn("relative grid aspect-[4/3] place-items-center overflow-hidden rounded-[10px]", speciesTone(s))}>
              {img ? (
                <Image src={img} alt="" fill sizes="140px" className="object-cover" />
              ) : (
                <Icon className="size-9" aria-hidden />
              )}
            </span>
            <span className={cn("pb-0.5 text-[13px] font-semibold", on ? "text-ink" : "text-ink-2")}>{SPECIES_LABEL[s]}</span>
          </button>
        );
      })}
    </div>
  );
}
