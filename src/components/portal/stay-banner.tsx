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
    <ul className="rise mt-3 space-y-2" aria-label="Estadías">
      {stays.map((s) => {
        const kind = s.kind as StayKind;
        const Icon = kind === "HOSPITALIZATION" ? BedDouble : Bone;
        const live = s.status === "ACTIVE";
        const reserved = s.status === "RESERVED";
        return (
          <li key={s.id}>
            <Link href={`/c/${slug}/portal/estadias/${s.id}`} className={`flex items-center gap-3.5 rounded-[24px] p-2 pr-4 text-ink transition-[background-color,transform] duration-200 active:scale-[0.985] ${live ? "glass-accent" : "glass [@media(hover:hover)]:hover:bg-white/85"}`}>
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/80"><Icon className="size-5" strokeWidth={1.75} aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold">
                  {live ? (kind === "HOSPITALIZATION" ? `${s.petName} está internado` : `${s.petName} está en la guardería`) : reserved ? `Reserva de ${s.petName}` : `${STAY_KIND_LABEL[kind]}${showPet ? ` de ${s.petName}` : ""}: informe de alta`}
                </span>
                <span className="tnum block text-[14px] text-ink-2">
                  {live ? `Desde el ${formatDate(s.admittedAt)}` : reserved ? `Ingresa el ${formatDate(s.admittedAt)}` : `${formatDate(s.admittedAt)}${s.dischargedAt ? ` a ${formatDate(s.dischargedAt)}` : ""}`}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink-2" strokeWidth={1.75} aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
