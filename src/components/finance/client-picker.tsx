"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
import { PetPhoto } from "@/components/ui/pet-photo";
import { cn, initials } from "@/lib/format";
import type { ClientOption } from "./payment-meta";

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function Thumb({ o }: { o: ClientOption }) {
  return o.kind === "pet" ? (
    <PetPhoto species={o.species ?? "OTHER"} photoUrl={o.photoUrl} size="sm" />
  ) : (
    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-apricot-soft text-[12px] font-semibold text-apricot-ink" aria-hidden>
      {initials(o.label)}
    </span>
  );
}

/**
 * Cliente del cobro (opcional): busca por mascota o por dueño. Sin opciones (`options` undefined)
 * el cliente viene fijo (ej. desde la ficha de una mascota) y solo se muestra.
 */
export function ClientPicker({
  id,
  options,
  value,
  onChange,
}: {
  id?: string;
  options?: ClientOption[];
  value: ClientOption | null;
  onChange: (v: ClientOption | null) => void;
}) {
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const [focused, setFocused] = React.useState(false);
  const listId = React.useId();

  const filtered = React.useMemo(() => {
    if (!options) return [];
    const terms = norm(query).split(/\s+/).filter(Boolean);
    const base = terms.length ? options.filter((o) => terms.every((t) => norm(`${o.label} ${o.hint ?? ""}`).includes(t))) : options;
    return base.slice(0, 30);
  }, [options, query]);

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-control border border-line-strong bg-surface p-2 pr-3">
        <Thumb o={value} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold leading-tight">{value.label}</span>
          {value.hint && <span className="block truncate text-[13px] text-ink-3">{value.hint}</span>}
        </span>
        {options && (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label={`Quitar cliente: ${value.label}`}
            className="grid size-8 place-items-center rounded-control text-ink-3 transition-[background-color,color,transform] duration-150 hover:bg-sunken hover:text-ink active:scale-95"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>
    );
  }
  if (!options) return null;

  const open = focused && query.length > 0;
  function pick(o: ClientOption) {
    onChange(o);
    setQuery("");
    setFocused(false);
  }

  return (
    <div className="relative">
      <div
        className={cn(
          "flex h-10 items-center gap-2.5 rounded-control border border-line-strong bg-surface px-3.5 transition-[border-color,box-shadow] duration-150",
          "focus-within:border-brand-700 focus-within:ring-[3px] focus-within:ring-brand/30",
        )}
      >
        <Search className="size-4 shrink-0 text-ink-3" aria-hidden />
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && filtered[active] ? `${listId}-${filtered[active].key}` : undefined}
          autoComplete="off"
          value={query}
          placeholder="Buscá por mascota o dueño…"
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 120)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setFocused(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, filtered.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && open && query && filtered[active]) {
              // Enter elige solo si hay búsqueda; sin texto envía el formulario.
              e.preventDefault();
              pick(filtered[active]);
            } else if (e.key === "Escape" && open) {
              e.stopPropagation();
              setFocused(false);
            }
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none! placeholder:text-ink-3"
        />
      </div>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Clientes"
          className="absolute inset-x-0 top-full z-10 mt-1.5 max-h-56 overflow-y-auto rounded-card border border-line bg-surface p-1.5 shadow-pop"
        >
          {filtered.length === 0 && <li className="px-3 py-5 text-center text-sm text-ink-3">No encontramos a nadie con ese nombre.</li>}
          {filtered.map((o, i) => (
            <li
              key={o.key}
              id={`${listId}-${o.key}`}
              role="option"
              aria-selected={i === active}
              onPointerEnter={() => setActive(i)}
              onPointerDown={(e) => {
                e.preventDefault();
                pick(o);
              }}
              className={cn("flex cursor-pointer items-center gap-3 rounded-control px-2 py-1.5", i === active && "bg-sunken")}
            >
              <Thumb o={o} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{o.label}</span>
                {o.hint && <span className="block truncate text-xs text-ink-3">{o.hint}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
