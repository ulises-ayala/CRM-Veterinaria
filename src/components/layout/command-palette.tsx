"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import * as RadixDialog from "@radix-ui/react-dialog";
import { Bell, Boxes, CalendarDays, CalendarPlus, ClipboardPlus, CornerDownLeft, LayoutDashboard, Loader2, Package, PawPrint, Search, SearchX, ShoppingCart, Stethoscope, UserPlus, Users, X } from "lucide-react";
import { PersonAvatar } from "@/components/ui/avatar";
import { PetPhoto } from "@/components/ui/pet-photo";
import { cn } from "@/lib/format";

interface Hit {
  type: "pet" | "owner" | "product";
  kind?: string;
  id: string;
  title: string;
  subtitle: string;
  href: string;
  species?: string;
  photoUrl?: string | null;
  ownerName?: string | null;
  pets?: { name: string; species: string; photoUrl: string | null }[];
}

interface Item {
  /** Solo mascotas: datos para el tile del selector. */
  species?: string;
  photoUrl?: string | null;
  ownerName?: string | null;
  key: string;
  label: string;
  hint?: string;
  href?: string;
  /** Acción en lugar de navegación (ej: pasar al modo "elegí la mascota"). */
  run?: () => void;
  group: string;
  icon: React.ReactNode;
}

const norm = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** "search": buscar y crear. "pick-pet": elegir la mascota a la que se le registra un evento. */
export type PaletteMode = "search" | "pick-pet";

const ACTIONS: Item[] = [
  { key: "a-pet", label: "Nueva mascota", href: "/panel/mascotas?nuevo=1", group: "Crear", icon: <PawPrint /> },
  { key: "a-appt", label: "Nuevo turno", href: "/panel/agenda?nuevo=1", group: "Crear", icon: <CalendarPlus /> },
  { key: "a-owner", label: "Nuevo dueño", href: "/panel/duenos?nuevo=1", group: "Crear", icon: <UserPlus /> },
  { key: "a-sale", label: "Nueva venta", href: "/panel/ventas/nueva", group: "Crear", icon: <ShoppingCart /> },
];

const PAGES: Item[] = [
  { key: "p-home", label: "Inicio", href: "/panel", group: "Ir a", icon: <LayoutDashboard /> },
  { key: "p-agenda", label: "Agenda", href: "/panel/agenda", group: "Ir a", icon: <CalendarDays /> },
  { key: "p-pets", label: "Mascotas", href: "/panel/mascotas", group: "Ir a", icon: <PawPrint /> },
  { key: "p-owners", label: "Dueños", href: "/panel/duenos", group: "Ir a", icon: <Users /> },
  { key: "p-rem", label: "Recordatorios", href: "/panel/recordatorios", group: "Ir a", icon: <Bell /> },
  { key: "p-sales", label: "Ventas", href: "/panel/ventas", group: "Ir a", icon: <ShoppingCart /> },
  { key: "p-inv", label: "Inventario", href: "/panel/inventario", group: "Ir a", icon: <Boxes /> },
];

/**
 * Buscador global ⌘K / Ctrl+K. Mascotas y dueños; ↑↓ para moverse, Enter abre la ficha, Esc cierra.
 * Se abre sin animación a propósito: es una acción de teclado que se repite todo el día.
 */
export function CommandPalette({
  open,
  onOpenChange,
  mode = "search",
  onModeChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  mode?: PaletteMode;
  onModeChange?: (m: PaletteMode) => void;
}) {
  const pick = mode === "pick-pet";
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [hits, setHits] = React.useState<Hit[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [searched, setSearched] = React.useState("");
  const [active, setActive] = React.useState(0);
  const listRef = React.useRef<HTMLUListElement>(null);
  const uid = React.useId();

  React.useEffect(() => {
    if (!open) {
      setQuery("");
      setHits([]);
      setSearched("");
      setActive(0);
    }
  }, [open]);

  React.useEffect(() => {
    const q = query.trim();
    if (!q && !pick) {
      setHits([]);
      setSearched("");
      setLoading(false);
      return;
    }
    setLoading(true);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}${pick ? "&scope=pets" : ""}`, { signal: ctrl.signal });
        const data = (await res.json()) as { hits: Hit[] };
        setHits(data.hits ?? []);
        setSearched(q);
        setActive(0);
        setLoading(false);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setLoading(false);
      }
    }, 140);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, pick]);

  const hasQuery = query.trim().length > 0;
  const items: Item[] = React.useMemo(() => {
    const q = norm(query.trim());
    const hitItems: Item[] = hits.map((h) =>
      h.type === "product"
        ? {
            key: `product-${h.id}`,
            label: h.title,
            hint: h.subtitle,
            href: h.href,
            group: "Productos y servicios",
            icon: <span className="grid size-10 place-items-center rounded-[10px] bg-sunken text-ink-2 [&>svg]:size-[18px]">{h.kind === "SERVICE" ? <Stethoscope /> : <Package />}</span>,
          }
        : h.type === "pet"
        ? {
            key: `pet-${h.id}`,
            label: h.title,
            hint: h.subtitle,
            href: pick ? `/panel/mascotas/${h.id}?evento=1` : h.href,
            species: h.species ?? "OTHER",
            photoUrl: h.photoUrl,
            ownerName: h.ownerName,
            group: pick && !hasQuery ? "Recientes" : "Mascotas",
            icon: <PetPhoto species={h.species ?? "OTHER"} photoUrl={h.photoUrl} size="sm" className="!size-10 !rounded-[10px]" />,
          }
        : {
            key: `owner-${h.id}`,
            label: h.title,
            hint: h.subtitle,
            href: h.href,
            group: "Dueños",
            icon: h.pets && h.pets.length > 0 ? (
              <span className="flex -space-x-2.5">
                {h.pets.slice(0, 3).map((p, i) => (
                  <PetPhoto key={i} species={p.species} photoUrl={p.photoUrl} size="sm" className="!size-8 !rounded-full ring-2 ring-surface" />
                ))}
              </span>
            ) : (
              <PersonAvatar name={h.title} size="sm" />
            ),
          },
    );
    if (pick) return hitItems;
    const eventAction: Item = { key: "a-event", label: "Registrar evento…", hint: "Elegí la mascota", group: "Crear", icon: <ClipboardPlus />, run: () => onModeChange?.("pick-pet") };
    const actions = [...ACTIONS, eventAction];
    if (!hasQuery) return [...actions, ...PAGES];
    return [...hitItems, ...actions.filter((a) => norm(a.label).includes(q))];
  }, [hasQuery, hits, pick, query, onModeChange]);

  function go(item: Item) {
    if (item.run) {
      setQuery("");
      item.run();
      return;
    }
    onOpenChange(false);
    if (item.href) router.push(item.href);
  }

  const gridMode = pick && !hasQuery;

  /** Columnas renderizadas: tiles que comparten la fila (offsetTop) del primero. */
  function gridColumns() {
    const opts = listRef.current?.querySelectorAll<HTMLElement>('[role="option"]');
    if (!opts || opts.length === 0) return 1;
    const top = opts[0].offsetTop;
    let n = 0;
    while (n < opts.length && opts[n].offsetTop === top) n++;
    return Math.max(n, 1);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const last = items.length - 1;
    if (gridMode && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      e.preventDefault();
      setActive((a) => (e.key === "ArrowRight" ? Math.min(a + 1, last) : Math.max(a - 1, 0)));
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      const step = gridMode ? gridColumns() : 1;
      setActive((a) => (a + step > last ? (gridMode ? a : last) : a + step));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const step = gridMode ? gridColumns() : 1;
      setActive((a) => Math.max(a - step, gridMode && a - step < 0 ? a : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (items[active]) go(items[active]);
    }
  }

  React.useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const groups = items.reduce<{ group: string; entries: { item: Item; index: number }[] }[]>((acc, item, index) => {
    const g = acc.find((x) => x.group === item.group);
    if (g) g.entries.push({ item, index });
    else acc.push({ group: item.group, entries: [{ item, index }] });
    return acc;
  }, []);
  const settled = (hasQuery || pick) && !loading && searched === query.trim();

  const total = items.length;
  const skeleton = pick && loading && hits.length === 0;
  const footer = (
    <div className="flex items-center gap-4 border-t border-line bg-sunken/50 px-4 py-2.5 text-xs text-ink-3">
      {pick ? (
        <span className="hidden sm:inline"><kbd className="font-sans font-semibold">{gridMode ? "↑↓←→" : "↑↓"}</kbd> moverse · <kbd className="font-sans font-semibold">Enter</kbd> elegir</span>
      ) : (
        <>
          <span><kbd className="font-sans font-semibold">↑↓</kbd> moverse</span>
          <span><kbd className="font-sans font-semibold">Enter</kbd> abrir</span>
        </>
      )}
      <span className="ml-auto" aria-live="polite">{settled ? `${total} ${total === 1 ? "resultado" : "resultados"}` : ""}</span>
    </div>
  );

  const noResults = settled && total === 0 && (
    <li role="presentation" className={cn("flex flex-col items-center gap-2 px-6 py-10 text-center", gridMode && "col-span-full")}>
      <SearchX className="size-6 text-ink-3" aria-hidden />
      <p className="font-medium">{pick ? (hasQuery ? <>No encontramos a “{query.trim()}”</> : "Todavía no hay mascotas cargadas") : <>No encontramos nada{hasQuery ? <> para “{query.trim()}”</> : null}</>}</p>
      <p className="text-sm text-ink-3">Probá con el nombre de la mascota, el apellido del dueño o su DNI.</p>
      {pick && (
        <button
          type="button"
          onClick={() => {
            onOpenChange(false);
            router.push("/panel/mascotas?nuevo=1");
          }}
          className="mt-2 inline-flex h-9 items-center gap-2 rounded-control border border-line-strong bg-surface px-3.5 text-sm font-medium transition-transform duration-150 ease-out hover:bg-sunken active:scale-[0.98]"
        >
          <PawPrint className="size-4" aria-hidden /> Cargar mascota nueva
        </button>
      )}
    </li>
  );

  const comboProps = {
    id: `${uid}-input`,
    role: "combobox" as const,
    "aria-expanded": true,
    "aria-controls": `${uid}-list`,
    "aria-activedescendant": items[active] ? `${uid}-opt-${active}` : undefined,
    "aria-autocomplete": "list" as const,
    name: "global-search",
    autoComplete: "off",
    spellCheck: false,
    value: query,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value),
    onKeyDown,
  };

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-[80] bg-night/30 backdrop-blur-[2px]" />
        <RadixDialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            document.getElementById(`${uid}-input`)?.focus();
          }}
          className={cn(
            "fixed left-1/2 top-[12vh] z-[80] w-[calc(100vw-1.5rem)] -translate-x-1/2 overflow-hidden rounded-[18px] border border-line bg-surface shadow-pop focus:outline-none",
            pick ? "max-w-[720px]" : "max-w-[600px]",
          )}
        >
          {pick ? (
            <div className="p-5 pb-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <RadixDialog.Title className="font-display text-[22px] leading-tight">Registrar evento</RadixDialog.Title>
                  <p className="mt-0.5 text-[13px] text-ink-3 sm:text-sm">Elegí la mascota</p>
                </div>
                <kbd className="mt-1 hidden rounded-md border border-line-strong px-1.5 py-0.5 text-[11px] font-medium text-ink-3 sm:block">Esc</kbd>
                <RadixDialog.Close aria-label="Cerrar" className="-mr-1.5 -mt-1 grid size-9 shrink-0 place-items-center rounded-control text-ink-3 transition-colors hover:bg-sunken hover:text-ink sm:hidden">
                  <X className="size-5" aria-hidden />
                </RadixDialog.Close>
              </div>
              <div className="mt-4 flex h-11 items-center gap-2.5 rounded-control border border-line-strong bg-sunken px-3 transition-[border-color,box-shadow] duration-150 focus-within:border-brand focus-within:bg-surface focus-within:ring-2 focus-within:ring-brand/20">
                <Search className="size-[18px] shrink-0 text-ink-3" aria-hidden />
                <input
                  {...comboProps}
                  placeholder="Buscá por mascota o dueño…"
                  style={{ outline: "none", borderRadius: 0 }}
                  className="h-full min-w-0 flex-1 bg-transparent text-base placeholder:text-ink-3"
                />
                {loading && <Loader2 className="size-4 shrink-0 animate-spin text-ink-3" aria-label="Buscando" />}
              </div>
            </div>
          ) : (
            <>
              <RadixDialog.Title className="sr-only">Buscar en la clínica</RadixDialog.Title>
              <div className="flex items-center gap-3 border-b border-line px-4">
                <Search className="size-5 shrink-0 text-ink-3" aria-hidden />
                <input
                  {...comboProps}
                  placeholder="Buscá mascotas, dueños o productos, o creá algo nuevo…"
                  style={{ outline: "none", borderRadius: 0 }}
                  className="h-14 min-w-0 flex-1 bg-transparent text-base placeholder:text-ink-3"
                />
                {loading ? <Loader2 className="size-4 animate-spin text-ink-3" aria-label="Buscando" /> : <kbd className="hidden rounded-md border border-line-strong px-1.5 py-0.5 text-[11px] font-medium text-ink-3 sm:block">Esc</kbd>}
              </div>
            </>
          )}

          {gridMode && !skeleton && total > 0 && (
            <p className="px-5 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Atendidas hace poco</p>
          )}
          {pick && !gridMode && total > 0 && (
            <p className="px-5 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Mascotas</p>
          )}

          {skeleton ? (
            <div aria-hidden className="grid grid-cols-2 gap-4 p-5 pt-3 sm:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="aspect-square animate-pulse rounded-[12px] bg-sunken" />
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-sunken" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-sunken" />
                </div>
              ))}
            </div>
          ) : gridMode ? (
            <ul
              id={`${uid}-list`}
              ref={listRef}
              role="listbox"
              aria-label="Mascotas recientes"
              className="grid max-h-[min(60vh,460px)] grid-cols-2 gap-4 overflow-y-auto p-5 pt-3 sm:grid-cols-4"
            >
              {noResults}
              {items.slice(0, 8).map((item, index) => (
                <li
                  key={item.key}
                  id={`${uid}-opt-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={index === active}
                  onPointerMove={() => setActive(index)}
                  onClick={() => go(item)}
                  className={cn(
                    "flex min-w-0 cursor-pointer flex-col gap-2 rounded-[14px] transition-transform duration-150 ease-out active:scale-[0.98]",
                    index === active && "ring-2 ring-brand ring-offset-2 ring-offset-surface",
                  )}
                >
                  <PetPhoto species={item.species ?? "OTHER"} photoUrl={item.photoUrl} size="fill" className="!aspect-square !h-auto !w-full !rounded-[12px]" />
                  <span className="min-w-0 px-0.5 pb-1">
                    <span className="block truncate text-[15px] font-semibold leading-tight">{item.label}</span>
                    <span className="mt-0.5 block truncate text-[13px] text-ink-3">{item.ownerName ?? "Sin dueño"}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <ul id={`${uid}-list`} ref={listRef} role="listbox" aria-label="Resultados" className="max-h-[min(55vh,420px)] overflow-y-auto p-2">
              {noResults}
              {groups.map((g) => (
                <li key={g.group} role="presentation" className="mb-1">
                  {!pick && <p className="px-3 pb-1 pt-2 text-xs font-semibold text-ink-3">{g.group}</p>}
                  <ul role="presentation">
                    {g.entries.map(({ item, index }) => (
                      <li
                        key={item.key}
                        id={`${uid}-opt-${index}`}
                        data-index={index}
                        role="option"
                        aria-selected={index === active}
                        onPointerMove={() => setActive(index)}
                        onClick={() => go(item)}
                        className={cn("flex cursor-pointer items-center gap-3 rounded-control px-3 py-2 transition-transform duration-150 ease-out", pick && "active:scale-[0.99]", index === active && "bg-sunken")}
                      >
                        <span className="grid min-w-10 shrink-0 place-items-center text-ink-3 [&>svg]:size-[18px]">{item.icon}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-medium">{item.label}</span>
                          {item.hint && <span className="block truncate text-[13px] text-ink-3">{item.hint}</span>}
                        </span>
                        {index === active && <CornerDownLeft className="size-4 shrink-0 text-ink-3" aria-hidden />}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
          {footer}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
