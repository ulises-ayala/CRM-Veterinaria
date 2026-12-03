"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import * as RadixDialog from "@radix-ui/react-dialog";
import { Bell, CalendarDays, CornerDownLeft, LayoutDashboard, Loader2, PawPrint, Search, SearchX, User, Users } from "lucide-react";
import { SpeciesAvatar } from "@/components/ui/avatar";
import { cn } from "@/lib/format";

interface Hit {
  type: "pet" | "owner";
  id: string;
  title: string;
  subtitle: string;
  href: string;
  species?: string;
}

interface Item {
  key: string;
  label: string;
  hint?: string;
  href: string;
  group: string;
  icon: React.ReactNode;
}

const PAGES: Item[] = [
  { key: "p-home", label: "Inicio", href: "/panel", group: "Ir a", icon: <LayoutDashboard /> },
  { key: "p-agenda", label: "Agenda", href: "/panel/agenda", group: "Ir a", icon: <CalendarDays /> },
  { key: "p-pets", label: "Mascotas", href: "/panel/mascotas", group: "Ir a", icon: <PawPrint /> },
  { key: "p-owners", label: "Dueños", href: "/panel/duenos", group: "Ir a", icon: <Users /> },
  { key: "p-rem", label: "Recordatorios", href: "/panel/recordatorios", group: "Ir a", icon: <Bell /> },
];

/**
 * Buscador global ⌘K / Ctrl+K. Mascotas y dueños; ↑↓ para moverse, Enter abre la ficha, Esc cierra.
 * Se abre sin animación a propósito: es una acción de teclado que se repite todo el día.
 */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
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
    if (!q) {
      setHits([]);
      setSearched("");
      setLoading(false);
      return;
    }
    setLoading(true);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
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
  }, [query]);

  const hasQuery = query.trim().length > 0;
  const items: Item[] = React.useMemo(() => {
    if (!hasQuery) return PAGES;
    return hits.map((h) => ({
      key: `${h.type}-${h.id}`,
      label: h.title,
      hint: h.subtitle,
      href: h.href,
      group: h.type === "pet" ? "Mascotas" : "Dueños",
      icon: h.type === "pet" ? <SpeciesAvatar species={h.species ?? "OTHER"} size="sm" className="!size-8 !rounded-lg" /> : <User />,
    }));
  }, [hasQuery, hits]);

  function go(item: Item) {
    onOpenChange(false);
    router.push(item.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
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
  const settled = hasQuery && !loading && searched === query.trim();

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-[80] bg-[oklch(0.25_0.04_255/0.38)] backdrop-blur-[2px]" />
        <RadixDialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            document.getElementById(`${uid}-input`)?.focus();
          }}
          className="fixed left-1/2 top-[12vh] z-[80] w-[calc(100vw-1.5rem)] max-w-[600px] -translate-x-1/2 overflow-hidden rounded-[1.25rem] border border-line bg-surface shadow-lg focus:outline-none"
        >
          <RadixDialog.Title className="sr-only">Buscar en la clínica</RadixDialog.Title>
          <div className="flex items-center gap-3 border-b border-line px-4">
            <Search className="size-5 shrink-0 text-ink-3" aria-hidden />
            <input
              id={`${uid}-input`}
              role="combobox"
              aria-expanded="true"
              aria-controls={`${uid}-list`}
              aria-activedescendant={items[active] ? `${uid}-opt-${active}` : undefined}
              aria-autocomplete="list"
              name="global-search"
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Buscá una mascota o un dueño…"
              className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-3 [&:focus-visible]:outline-none"
            />
            {loading ? <Loader2 className="size-4 animate-spin text-ink-3" aria-label="Buscando" /> : <kbd className="hidden rounded-md border border-line-strong px-1.5 py-0.5 text-[11px] font-medium text-ink-3 sm:block">Esc</kbd>}
          </div>

          <ul id={`${uid}-list`} ref={listRef} role="listbox" aria-label="Resultados" className="max-h-[min(55vh,420px)] overflow-y-auto p-2">
            {settled && items.length === 0 && (
              <li role="presentation" className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                <SearchX className="size-6 text-ink-3" aria-hidden />
                <p className="font-medium">No encontramos nada para “{query.trim()}”</p>
                <p className="text-sm text-ink-3">Probá con el nombre de la mascota, el apellido del dueño o su DNI.</p>
              </li>
            )}
            {groups.map((g) => (
              <li key={g.group} role="presentation" className="mb-1">
                <p className="px-3 pb-1 pt-2 text-xs font-semibold text-ink-3">{g.group}</p>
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
                      className={cn("flex cursor-pointer items-center gap-3 rounded-[0.7rem] px-3 py-2", index === active && "bg-sunken")}
                    >
                      <span className="grid size-8 shrink-0 place-items-center text-ink-3 [&>svg]:size-[18px]">{item.icon}</span>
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
          <div className="flex items-center gap-4 border-t border-line bg-paper/70 px-4 py-2.5 text-xs text-ink-3">
            <span><kbd className="font-sans font-semibold">↑↓</kbd> moverse</span>
            <span><kbd className="font-sans font-semibold">Enter</kbd> abrir</span>
            <span className="ml-auto" aria-live="polite">{settled ? `${items.length} ${items.length === 1 ? "resultado" : "resultados"}` : ""}</span>
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
