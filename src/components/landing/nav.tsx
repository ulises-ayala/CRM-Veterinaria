"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { HuellaWordmark } from "@/components/ui/logo";

export const NAV_LINKS = [
  { href: "#como-funciona", label: "Cómo funciona" },
  { href: "#modulos", label: "Módulos" },
  { href: "#para-la-clinica", label: "Para la clínica" },
  { href: "#para-los-duenos", label: "Para los dueños" },
  { href: "#preguntas", label: "Preguntas" },
];

/** Píldora de navegación flotante, translúcida sobre el papel. En mobile: logo + Ingresar + menú con una hoja simple. */
export function LandingNav() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="fixed inset-x-3 top-3 z-50 mx-auto max-w-[1240px] sm:inset-x-6 sm:top-4">
      <div className="flex h-14 items-center justify-between rounded-full border border-line/70 bg-paper/[0.92] pl-3 shadow-[0_10px_30px_-14px_rgb(10_20_35/0.35)] pr-2 text-ink backdrop-blur-md sm:pl-4">
        <Link href="/" aria-label="Huella, inicio" className="flex items-center rounded-full">
          <HuellaWordmark className="gap-2 [&>span:first-child]:size-8 [&>span:last-child]:text-[20px]" />
        </Link>
        <nav aria-label="Principal" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((l) => (
            <a key={l.href} href={l.href} className="rounded-full px-3.5 py-2 text-[14px] font-medium text-ink-2 transition-colors duration-150 hover:bg-sunken hover:text-ink">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
          <Link href="/login" className={buttonClass("primary", "md", "rounded-full px-5")}>Ingresar</Link>
          <button
            type="button"
            className="grid size-10 place-items-center rounded-full text-ink transition-colors hover:bg-sunken lg:hidden"
            aria-expanded={open}
            aria-controls="landing-menu"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>
      {open && (
        <div id="landing-menu" className="rise mt-2 rounded-3xl border border-line/70 bg-paper p-3 text-ink shadow-pop lg:hidden">
          <ul>
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href} onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3.5 font-display text-[22px] font-semibold tracking-[-0.03em] hover:bg-sunken">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </header>
  );
}
