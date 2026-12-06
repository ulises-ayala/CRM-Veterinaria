import Link from "next/link";
import { BedDouble, Bone, ChevronRight } from "lucide-react";
import { STAY_KIND_LABEL, type StayKind } from "@/lib/constants";
import { formatDate } from "@/lib/dates";

export interface PortalStayItem {
  id: string;
  kind: string;
  status: string;
  petName: string;
  admittedAt: Date;
  dischargedAt: Date | null;
}

/** Estadías de las mascotas del dueño: en curso (se ven con el aviso) y las últimas con alta (para bajar el informe). Solo lectura. */
export function PortalStays({ slug, stays, showPet }: { slug: string; stays: PortalStayItem[]; showPet?: boolean }) {
  if (stays.length === 0) return null;
  return (
    <ul className="rise mt-4 space-y-3" aria-label="Estadías">
      {stays.map((s) => {
        const kind = s.kind as StayKind;
        const Icon = kind === "HOSPITALIZATION" ? BedDouble : Bone;
        const live = s.status === "ACTIVE";
        const reserved = s.status === "RESERVED";
        return (
          <li key={s.id}>
            <Link href={`/c/${slug}/portal/estadias/${s.id}`} className={`flex items-center gap-4 rounded-card p-4 transition-colors ${live ? "bg-brand-100 text-brand-800 hover:bg-brand-100/70" : "bg-sunken text-ink hover:bg-sunken/70"}`}>
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/70"><Icon className="size-5" aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold">
                  {live ? (kind === "HOSPITALIZATION" ? `${s.petName} está internado` : `${s.petName} está en la guardería`) : reserved ? `Reserva de ${s.petName}` : `${STAY_KIND_LABEL[kind]}${showPet ? ` de ${s.petName}` : ""}: informe de alta`}
                </span>
                <span className="tnum block text-[14px] opacity-80">
                  {live ? `Desde el ${formatDate(s.admittedAt)}` : reserved ? `Ingresa el ${formatDate(s.admittedAt)}` : `${formatDate(s.admittedAt)}${s.dischargedAt ? ` a ${formatDate(s.dischargedAt)}` : ""}`}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 opacity-60" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
