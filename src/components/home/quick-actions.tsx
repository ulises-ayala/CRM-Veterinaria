"use client";

import Link from "next/link";
import { CalendarPlus, ClipboardPlus, PawPrint } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/format";

/** Registrar evento: abre el selector global de mascota (AppShell escucha "huella:pick-pet"). */
export function PickPetButton({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("huella:pick-pet"))} className={className}>
      {children}
    </button>
  );
}

const mobile =
  "flex h-12 items-center justify-center gap-1.5 rounded-full text-[14px] font-medium transition-[transform,background-color] duration-150 ease-snap active:scale-[0.97]";

/** Tres acciones rápidas: fila de 3 píldoras en mobile, botones en desktop. */
export function QuickActions() {
  return (
    <>
      <div className="grid grid-cols-3 gap-2 sm:hidden">
        <PickPetButton className={cn(mobile, "bg-night text-night-fg")}>
          <ClipboardPlus className="size-[18px]" strokeWidth={1.75} aria-hidden /> Evento
        </PickPetButton>
        <Link href="/panel/agenda?nuevo=1" className={cn(mobile, "pill-white text-ink")}>
          <CalendarPlus className="size-[18px]" strokeWidth={1.75} aria-hidden /> Turno
        </Link>
        <Link href="/panel/mascotas?nuevo=1" className={cn(mobile, "pill-white text-ink")}>
          <PawPrint className="size-[18px]" strokeWidth={1.75} aria-hidden /> Mascota
        </Link>
      </div>
      <div className="hidden shrink-0 items-center gap-2 sm:flex">
        <PickPetButton className={buttonClass("night", "md")}>
          <ClipboardPlus className="size-4" strokeWidth={1.75} aria-hidden /> Registrar evento
        </PickPetButton>
        <Link href="/panel/agenda?nuevo=1" className={buttonClass("secondary", "md")}>
          <CalendarPlus className="size-4" strokeWidth={1.75} aria-hidden /> Nuevo turno
        </Link>
        <Link href="/panel/mascotas?nuevo=1" className={buttonClass("secondary", "md")}>
          <PawPrint className="size-4" strokeWidth={1.75} aria-hidden /> Nueva mascota
        </Link>
      </div>
    </>
  );
}
