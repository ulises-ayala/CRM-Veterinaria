"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { PetPhoto } from "@/components/ui/pet-photo";
import { cn } from "@/lib/format";

export interface PetOption {
  value: string;
  label: string;
  /** Dueño principal: se muestra bajo el nombre y también se busca por él. */
  hint?: string;
  species: string;
  photoUrl: string | null;
}

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Buscador de mascota con foto y dueño en cada opción (combobox). Emite un input hidden con `name`.
 * Una vez elegida, la mascota queda como una ficha chica con "Cambiar".
 */
export function PetPicker({
  id,
  name,
  options,
  defaultValue,
  invalid,
  placeholder = "Buscá por mascota o dueño…",
  onChange,
}: {
  id?: string;
  name: string;
  options: PetOption[];
  defaultValue?: string;
  invalid?: boolean;
  placeholder?: string;
  onChange?: (value: string) => void;
}) {
  const [value, setValue] = React.useState(defaultValue ?? "");
  const [editing, setEditing] = React.useState(!defaultValue);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listId = React.useId();
  const selected = options.find((o) => o.value === value);

  const filtered = React.useMemo(() => {
    const terms = norm(query).split(/\s+/).filter(Boolean);
    const base = terms.length
      ? options.filter((o) => {
          const hay = norm(`${o.label} ${o.hint ?? ""}`);
          return terms.every((t) => hay.includes(t));
        })
      : options;
    return base.slice(0, 40);
  }, [options, query]);

  const showList = editing;

  React.useEffect(() => {
    if (!editing || !selected) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setEditing(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [editing, selected]);

  React.useEffect(() => {
    if (editing && selected) inputRef.current?.focus();
  }, [editing, selected]);

  function pick(v: string) {
    setValue(v);
    setEditing(false);
    setQuery("");
    onChange?.(v);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filtered[active]) pick(filtered[active].value);
    } else if (e.key === "Escape" && selected) {
      e.stopPropagation();
      setEditing(false);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <input type="hidden" name={name} value={value} />
      {selected && !editing ? (
        <button
          type="button"
          id={id}
          onClick={() => {
            setEditing(true);
            setActive(0);
          }}
          aria-label={`Mascota: ${selected.label}. Cambiar`}
          className={cn(
            "flex w-full items-center gap-3 rounded-control border border-line-strong bg-surface p-2 pr-3.5 text-left",
            "transition-[border-color,transform] duration-150 hover:border-ink-3/60 active:scale-[0.99]",
          )}
        >
          <PetPhoto species={selected.species} photoUrl={selected.photoUrl} size="md" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[16px] font-semibold leading-tight">{selected.label}</span>
            {selected.hint && <span className="block truncate text-[13px] text-ink-3">{selected.hint}</span>}
          </span>
          <span className="flex items-center gap-1 text-[13px] font-medium text-ink-3">
            Cambiar <ChevronsUpDown className="size-3.5" aria-hidden strokeWidth={1.75} />
          </span>
        </button>
      ) : (
        <div
          className={cn(
            "flex h-11 items-center gap-2.5 rounded-control border bg-surface px-3.5 transition-[border-color,box-shadow] duration-150",
            "focus-within:border-brand-700 focus-within:ring-[3px] focus-within:ring-brand/30",
            invalid ? "border-danger" : "border-line-strong",
          )}
        >
          <Search className="size-4 shrink-0 text-ink-3" aria-hidden strokeWidth={1.75} />
          <input
            ref={inputRef}
            id={id}
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={filtered[active] ? `${listId}-${filtered[active].value}` : undefined}
            aria-invalid={invalid || undefined}
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-3"
          />
        </div>
      )}
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Mascotas"
          className="mt-1.5 max-h-60 overflow-y-auto rounded-card glass p-1.5"
        >
          {filtered.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-3">No encontramos esa mascota.</li>}
          {filtered.map((o, i) => (
            <li
              key={o.value}
              id={`${listId}-${o.value}`}
              role="option"
              aria-selected={o.value === value}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(o.value)}
              className={cn("flex cursor-pointer items-center gap-3 rounded-control px-2 py-1.5", i === active && "bg-sunken")}
            >
              <PetPhoto species={o.species} photoUrl={o.photoUrl} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{o.label}</span>
                {o.hint && <span className="block truncate text-xs text-ink-3">{o.hint}</span>}
              </span>
              {o.value === value && <Check className="size-4 shrink-0 text-brand-700" aria-hidden strokeWidth={1.75} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
