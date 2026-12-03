"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { cn } from "@/lib/format";

export interface SearchOption {
  value: string;
  label: string;
  hint?: string;
}

/** Selector con búsqueda (sin dependencias). Emite un input hidden con `name`. */
export function SearchSelect({
  name,
  options,
  defaultValue,
  placeholder = "Buscar…",
  emptyText = "Sin resultados",
  invalid,
  id,
  onChange,
}: {
  name: string;
  options: SearchOption[];
  defaultValue?: string;
  placeholder?: string;
  emptyText?: string;
  invalid?: boolean;
  id?: string;
  onChange?: (value: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [value, setValue] = React.useState(defaultValue ?? "");
  const [active, setActive] = React.useState(0);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const listId = React.useId();

  const selected = options.find((o) => o.value === value);
  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q
      ? options.filter((o) => (o.label + " " + (o.hint ?? "")).toLowerCase().includes(q))
      : options;
    return base.slice(0, 50);
  }, [options, query]);

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function pick(v: string) {
    setValue(v);
    setOpen(false);
    setQuery("");
    onChange?.(v);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      if (filtered[active]) pick(filtered[active].value);
    } else if (e.key === "Escape" && open) {
      e.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className="relative" onKeyDown={onKeyDown}>
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={invalid || undefined}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-control border border-line-strong bg-surface px-3.5 text-left text-[15px] shadow-xs",
          "transition-[border-color,box-shadow] duration-150 hover:border-ink-3/50 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15",
          invalid && "border-danger",
        )}
      >
        <span className={cn("truncate", !selected && "text-ink-3")}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-ink-3" aria-hidden />
      </button>
      {open && (
        <div
          className="absolute z-[60] mt-1.5 w-full origin-top overflow-hidden rounded-[0.85rem] border border-line bg-surface shadow-lg"
          style={{ animation: "dialog-in 160ms var(--ease-out) both" }}
        >
          <div className="flex items-center gap-2 border-b border-line px-3">
            <Search className="size-4 text-ink-3" aria-hidden />
            <input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              placeholder="Escribí para filtrar"
              className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-ink-3"
              aria-label="Filtrar opciones"
            />
          </div>
          <ul id={listId} role="listbox" className="max-h-56 overflow-y-auto p-1.5">
            {filtered.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-3">{emptyText}</li>}
            {filtered.map((o, i) => (
              <li
                key={o.value}
                role="option"
                aria-selected={o.value === value}
                onPointerEnter={() => setActive(i)}
                onClick={() => pick(o.value)}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-3 rounded-[0.6rem] px-3 py-2 text-sm",
                  i === active && "bg-sunken",
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{o.label}</span>
                  {o.hint && <span className="block truncate text-xs text-ink-3">{o.hint}</span>}
                </span>
                {o.value === value && <Check className="size-4 shrink-0 text-brand" aria-hidden />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
