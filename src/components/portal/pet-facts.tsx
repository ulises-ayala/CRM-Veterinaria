import * as React from "react";
import { ArrowDown, ArrowUp, Cake, Mars, Scissors, ShieldCheck, Venus, Weight } from "lucide-react";
import { cn } from "@/lib/format";

export interface PetFactsProps {
  age: string | null;
  sex: "MALE" | "FEMALE" | string;
  sexLabel: string;
  weightLabel: string | null;
  /** Diferencia en kg contra el pesaje anterior (null si no hay) */
  weightDeltaKg: number | null;
  weightDeltaLabel: string | null;
  neutered: boolean;
  className?: string;
}

function Tile({ icon, label, children, className }: { icon: React.ReactNode; label: string; children: React.ReactNode; className?: string }) {
  return (
    <li className={cn("rounded-[24px] glass p-3 sm:p-3.5", className)}>
      <p className="flex items-center gap-2 text-[13px] text-ink-2">
        <span aria-hidden className="pill-white grid size-8 place-items-center rounded-full text-ink [&>svg]:size-4 [&>svg]:stroke-[1.75]">{icon}</span>
        {label}
      </p>
      <div className="mt-2.5 px-1 text-[21px] font-medium leading-tight tracking-[-0.02em] text-ink">{children}</div>
    </li>
  );
}

/** Datos básicos de la mascota en tarjetas grandes: edad, sexo, peso y castración. */
export function PetFacts({ age, sex, sexLabel, weightLabel, weightDeltaKg, weightDeltaLabel, neutered, className }: PetFactsProps) {
  const female = sex === "FEMALE";
  const up = weightDeltaKg != null && weightDeltaKg > 0;
  return (
    <ul className={cn("grid grid-cols-2 gap-2 sm:grid-cols-4", className)} aria-label="Datos de la mascota">
      <Tile icon={<Cake />} label="Edad">
        <div>{age ?? <span className="text-ink-3">Sin dato</span>}</div>
      </Tile>
      <Tile icon={female ? <Venus /> : <Mars />} label="Sexo">
        <div>{sexLabel}</div>
      </Tile>
      <Tile icon={<Weight />} label="Peso">
        <div className="flex flex-wrap items-baseline gap-x-2">
          {weightLabel ? <span className="tnum">{weightLabel}</span> : <span className="text-ink-3">Sin dato</span>}
          {weightLabel && weightDeltaKg != null && weightDeltaKg !== 0 && weightDeltaLabel && (
            <span className="tnum inline-flex items-center gap-0.5 font-sans text-[13px] font-medium text-ink-2">
              {up ? <ArrowUp className="size-3.5" aria-hidden /> : <ArrowDown className="size-3.5" aria-hidden />}
              {weightDeltaLabel}
              <span className="sr-only">{up ? " más que la vez anterior" : " menos que la vez anterior"}</span>
            </span>
          )}
        </div>
      </Tile>
      <Tile icon={neutered ? <ShieldCheck /> : <Scissors />} label={female ? "Castrada" : "Castrado"}>
        <div>{neutered ? "Sí" : "No"}</div>
      </Tile>
    </ul>
  );
}
