"use client";

import * as React from "react";
import { Barcode, Search, Stethoscope, Package } from "lucide-react";
import type { PosProduct } from "@/server/services/catalog";
import { cn } from "@/lib/format";
import { formatARS } from "@/lib/money";
import { formatQty, isLowStock, parseQty } from "@/lib/sales-math";

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** "3*7790001" o "1,5 x ALI3" → cantidad + texto a buscar. */
export function splitQtyPrefix(raw: string): { qtyMilli: number | null; text: string } {
  const m = /^\s*(\d+(?:[.,]\d{1,3})?)\s*[*x×]\s*(.+)$/i.exec(raw);
  if (!m) return { qtyMilli: null, text: raw.trim() };
  return { qtyMilli: parseQty(m[1]), text: m[2].trim() };
}

export function searchProducts(products: PosProduct[], text: string, limit = 8): PosProduct[] {
  const terms = norm(text).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  return products
    .filter((p) => {
      const hay = norm(`${p.name} ${p.code} ${p.barcode ?? ""} ${p.categoryName ?? ""}`);
      return terms.every((t) => hay.includes(t));
    })
    .slice(0, limit);
}

/** Coincidencia exacta de código de barras o código interno (lo que hace un lector de códigos). */
export function exactMatch(products: PosProduct[], text: string): PosProduct | null {
  const t = text.trim().toLowerCase();
  if (!t) return null;
  return products.find((p) => p.barcode?.toLowerCase() === t) ?? products.find((p) => p.code.toLowerCase() === t) ?? null;
}

export function StockChip({ p }: { p: PosProduct }) {
  if (!p.trackStock) return null;
  const out = p.stockMilli <= 0;
  const low = !out && isLowStock(p.stockMilli, p.minStockMilli);
  return (
    <span className={cn("tnum text-[12px]", out ? "font-medium text-danger-ink" : low ? "text-warn-ink" : "text-ink-3")}>
      {out ? "Sin stock" : `Stock ${formatQty(p.stockMilli, p.unitLabel)}`}
    </span>
  );
}

/**
 * Buscador del POS. Los lectores de códigos de barras "tipean" el código muy rápido y terminan con Enter:
 * si lo escrito coincide EXACTO con un código de barras o código interno, se agrega solo. Si no, Enter agrega el
 * resultado resaltado (↑↓ para moverse). Acepta "3*código" para cargar cantidad.
 */
export function ProductSearch({
  products,
  onAdd,
  inputRef,
  placeholder = "Escaneá un código o buscá por nombre…",
  autoFocus,
  onMiss,
}: {
  products: PosProduct[];
  onAdd: (p: PosProduct, qtyMilli?: number) => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  placeholder?: string;
  autoFocus?: boolean;
  onMiss?: (text: string) => void;
}) {
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const [focused, setFocused] = React.useState(false);
  const listId = React.useId();
  const { qtyMilli, text } = splitQtyPrefix(query);
  const results = React.useMemo(() => searchProducts(products, text), [products, text]);
  const open = focused && text.length > 0;

  function pick(p: PosProduct) {
    onAdd(p, qtyMilli ?? undefined);
    setQuery("");
    setActive(0);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Escape" && query) {
      e.preventDefault();
      e.stopPropagation();
      setQuery("");
    } else if (e.key === "Enter") {
      if (!text) return; // sin texto, Enter no hace nada (no manda el formulario)
      e.preventDefault();
      const exact = exactMatch(products, text);
      if (exact) return pick(exact);
      if (results[active]) return pick(results[active]);
      onMiss?.(text);
    }
  }

  return (
    <div className="relative">
      <div className="flex h-12 items-center gap-3 rounded-control border border-line-strong bg-field px-4 transition-[border-color,box-shadow,background-color] duration-150 hover:border-ink-3/50 focus-within:border-brand-700 focus-within:bg-white focus-within:ring-[3px] focus-within:ring-brand/25">
        <Search className="size-[18px] shrink-0 text-ink-3" aria-hidden strokeWidth={1.75} />
        <input
          ref={inputRef as React.RefObject<HTMLInputElement>}
          autoFocus={autoFocus}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label="Buscar producto o servicio"
          aria-activedescendant={open && results[active] ? `${listId}-${results[active].id}` : undefined}
          autoComplete="off"
          spellCheck={false}
          value={query}
          placeholder={placeholder}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 120)}
          onKeyDown={onKeyDown}
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none! placeholder:text-ink-3"
        />
        <Barcode className="hidden size-5 shrink-0 text-ink-3 sm:block" aria-hidden strokeWidth={1.75} />
      </div>
      {open && (
        <ul id={listId} role="listbox" aria-label="Resultados" className="absolute inset-x-0 top-full z-20 mt-1.5 max-h-[340px] overflow-y-auto rounded-card glass-pop p-1.5 shadow-pop">
          {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-3">No encontramos “{text}”. Probá con otro nombre o con el código.</li>}
          {results.map((p, i) => (
            <li
              key={p.id}
              id={`${listId}-${p.id}`}
              role="option"
              aria-selected={i === active}
              onPointerEnter={() => setActive(i)}
              onPointerDown={(e) => {
                e.preventDefault();
                pick(p);
              }}
              className={cn("flex cursor-pointer items-center gap-3 rounded-control px-2.5 py-2", i === active && "bg-sunken")}
            >
              <span className="pill-white grid size-9 shrink-0 place-items-center rounded-full text-ink-2" aria-hidden>
                {p.kind === "SERVICE" ? <Stethoscope className="size-[18px]" strokeWidth={1.75} /> : <Package className="size-[18px]" strokeWidth={1.75} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium leading-tight">{p.name}</span>
                <span className="flex flex-wrap items-center gap-x-2 text-[12.5px] text-ink-3">
                  <span className="tnum">{p.code}</span>
                  {p.categoryName && <span>· {p.categoryName}</span>}
                  <StockChip p={p} />
                </span>
              </span>
              <span className="shrink-0 text-right">
                {p.priceMode === "OPEN" ? (
                  <span className="text-[13px] font-medium text-ink-3">Precio abierto</span>
                ) : (
                  <>
                    <span className="tnum block text-[15px] font-medium">{formatARS(p.priceCents)}{p.unitMode === "FRACTIONAL" && <span className="text-[12px] font-normal text-ink-3"> / {p.unitLabel}</span>}</span>
                    {p.promoDiscountPct > 0 && <span className="tnum block text-[12px] text-ok-ink">-{p.promoDiscountPct}% promo</span>}
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
