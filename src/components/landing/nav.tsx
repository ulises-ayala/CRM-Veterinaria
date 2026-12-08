"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { HuellaWordmark } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/format";

export const NAV_LINKS = [
  { href: "#como-funciona", label: "Cómo funciona" },
  { href: "#modulos", label: "Módulos" },
  { href: "#para-los-duenos", label: "Para los dueños" },
  { href: "#planes", label: "Planes" },
  { href: "#preguntas", label: "Preguntas" },
];

/** Sección que cruza el centro de la ventana (para marcar el ítem activo en tinta). */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const visible = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target.id);
          else visible.delete(e.target.id);
        }
        setActive(ids.find((id) => visible.has(id)) ?? null);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [ids]);
  return active;
}

const IDS = NAV_LINKS.map((l) => l.href.slice(1));

/** Navegación flotante: marca a la izquierda, píldora de vidrio centrada (activo = tinta) y "Ingresar" en tinta. */
export function LandingNav() {
  const [open, setOpen] = useState(false);
  const active = useActiveSection(IDS);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-4">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <Link href="/" aria-label="Huella, inicio" className="glass-strong flex h-12 items-center rounded-full pl-1.5 pr-4 text-ink justify-self-start">
          <HuellaWordmark className="gap-2 [&>span:last-child]:text-[19px]" />
        </Link>

        <nav aria-label="Principal" className="glass-strong hidden h-12 items-center gap-0.5 rounded-full p-1 lg:flex">
          {NAV_LINKS.map((l) => {
            const on = active === l.href.slice(1);
            return (
              <a
                key={l.href}
                href={l.href}
                aria-current={on ? "location" : undefined}
                className={cn(
                  "flex h-10 items-center rounded-full px-4 text-[14px] font-medium transition-[background-color,color] duration-200 ease-[var(--ease-out)]",
                  on ? "bg-night text-night-fg" : "text-ink-2 hover:bg-sunken hover:text-ink",
                )}
              >
                {l.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 justify-self-end">
          <ThemeToggle className="glass-strong size-12 max-sm:hidden" />
          <Link href="/login" className={buttonClass("primary", "lg", "h-12 gap-2.5 pl-6 pr-1.5")}>
            Ingresar
            <span className="grid size-9 place-items-center rounded-full bg-night-fg text-night" aria-hidden>
              <ArrowUpRight className="size-4" strokeWidth={1.75} />
            </span>
          </Link>
          <button
            type="button"
            className="glass-strong grid size-12 place-items-center rounded-full text-ink transition-transform active:scale-95 lg:hidden"
            aria-expanded={open}
            aria-controls="landing-menu"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" strokeWidth={1.75} aria-hidden /> : <Menu className="size-5" strokeWidth={1.75} aria-hidden />}
          </button>
        </div>
      </div>
      {open && (
        <div id="landing-menu" className="rise glass-pop mx-auto mt-2 max-w-[1240px] rounded-[28px] p-2 text-ink shadow-pop lg:hidden">
          <ul>
            {NAV_LINKS.map((l) => {
              const on = active === l.href.slice(1);
              return (
                <li key={l.href}>
                  <a
                    href={l.href}
                    onClick={() => setOpen(false)}
                    aria-current={on ? "location" : undefined}
                    className={cn(
                      "block rounded-[20px] px-4 py-3.5 font-display text-[22px] font-medium tracking-[-0.03em]",
                      on ? "bg-night text-night-fg" : "hover:bg-sunken",
                    )}
                  >
                    {l.label}
                  </a>
                </li>
              );
            })}
          </ul>
          <div className="mt-1 flex items-center justify-between border-t border-line px-4 pb-2 pt-3">
            <span className="text-[15px] text-ink-2">Tema</span>
            <ThemeToggle />
          </div>
        </div>
      )}
    </header>
  );
}
