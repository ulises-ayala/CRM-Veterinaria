"use client";

import * as React from "react";
import Link from "next/link";
import { BedDouble, Bone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/format";
import type { PetOption } from "@/components/agenda/pet-picker";
import { AdmitDialog, type KennelOption, type RateOption, type StaffOption } from "./admit-dialog";

export type StayView = "tablero" | "calendario" | "historial";
const VIEWS: { value: StayView; label: string }[] = [
  { value: "tablero", label: "Tablero" },
  { value: "calendario", label: "Calendario de jaulas" },
  { value: "historial", label: "Historial" },
];

/** Cabecera de Internación: título, resumen, navegación entre vistas y los dos ingresos (que también se abren por URL desde "+ Nuevo" o la sala). */
export function StayHeader({
  view,
  summary,
  canHospitalize,
  pets,
  kennels,
  staff,
  rates,
  currentStaffId,
  todayInput,
  tomorrowInput,
  initialOpen,
  defaultPetId,
  ticketId,
}: {
  view: StayView;
  summary: string;
  canHospitalize: boolean;
  pets: PetOption[];
  kennels: KennelOption[];
  staff: StaffOption[];
  rates: RateOption[];
  currentStaffId: string;
  todayInput: string;
  tomorrowInput: string;
  initialOpen?: "hospitalizacion" | "guarderia";
  defaultPetId?: string;
  ticketId?: string;
}) {
  const [open, setOpen] = React.useState<"HOSPITALIZATION" | "BOARDING" | null>(
    initialOpen === "hospitalizacion" && canHospitalize ? "HOSPITALIZATION" : initialOpen === "guarderia" ? "BOARDING" : null,
  );
  const common = { pets, kennels, staff, rates, currentStaffId, todayInput, tomorrowInput, ticketId, defaultPetId };
  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[36px] leading-[1] sm:text-5xl">Internación</h1>
          <p className="mt-3 text-[15px] text-ink-2" aria-live="polite">{summary}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canHospitalize && (
            <Button size="lg" onClick={() => setOpen("HOSPITALIZATION")}>
              <BedDouble className="size-4" aria-hidden /> Internar
            </Button>
          )}
          <Button size="lg" variant={canHospitalize ? "secondary" : "primary"} onClick={() => setOpen("BOARDING")}>
            <Bone className="size-4" aria-hidden /> Guardería
          </Button>
        </div>
      </header>
      <nav aria-label="Vistas" className="-mx-1 mb-6 flex gap-1 overflow-x-auto border-b border-line px-1">
        {VIEWS.map((v) => (
          <Link
            key={v.value}
            href={v.value === "tablero" ? "/panel/internacion" : `/panel/internacion?vista=${v.value}`}
            aria-current={view === v.value ? "page" : undefined}
            className={cn(
              "relative whitespace-nowrap px-3.5 py-3 text-sm font-medium transition-colors",
              view === v.value ? "text-ink after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:bg-brand-600" : "text-ink-3 hover:text-ink",
            )}
          >
            {v.label}
          </Link>
        ))}
      </nav>
      {canHospitalize && <AdmitDialog open={open === "HOSPITALIZATION"} onOpenChange={(o) => setOpen(o ? "HOSPITALIZATION" : null)} kind="HOSPITALIZATION" {...common} />}
      <AdmitDialog open={open === "BOARDING"} onOpenChange={(o) => setOpen(o ? "BOARDING" : null)} kind="BOARDING" {...common} />
    </>
  );
}
