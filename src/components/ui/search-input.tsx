"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/format";

/** Búsqueda instantánea: actualiza ?q= con debounce corto y deja que el server filtre. */
export function SearchInput({ placeholder, className, param = "q", size = "md" }: { placeholder: string; className?: string; param?: string; size?: "md" | "sm" }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = React.useState(params.get(param) ?? "");
  const [pending, startTransition] = React.useTransition();
  const first = React.useRef(true);

  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      const next = new URLSearchParams(params.toString());
      if (value.trim()) next.set(param, value.trim());
      else next.delete(param);
      startTransition(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
    }, 180);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className={cn("relative", className)} role="search">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-ink-3" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn("w-full rounded-full border border-line-strong bg-field pl-11 pr-10 text-[15px] transition-[border-color,box-shadow,background-color] duration-150 placeholder:text-ink-3 hover:border-ink-3/50 focus:border-brand-700 focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-brand/25 [&::-webkit-search-cancel-button]:hidden", size === "sm" ? "h-10" : "h-11")}
      />
      <div className="absolute right-3 top-1/2 -translate-y-1/2">
        {pending ? (
          <Loader2 className="size-4 animate-spin text-ink-3" aria-label="Buscando" />
        ) : value ? (
          <button type="button" aria-label="Limpiar búsqueda" onClick={() => setValue("")} className="grid size-6 place-items-center rounded-full text-ink-3 hover:bg-sunken hover:text-ink">
            <X className="size-3.5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
