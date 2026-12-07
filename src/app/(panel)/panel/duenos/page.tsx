import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle, Phone, SearchX } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { listLocalities, listOwners, listSegments } from "@/server/services/owners";
import { SegmentTag } from "@/components/owners/segment-tag";
import { chipClass } from "@/components/ui/chip-class";
import { getHealthPlan } from "@/server/services/onboarding";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PersonAvatar } from "@/components/ui/avatar";
import { PetPhoto } from "@/components/ui/pet-photo";
import { SearchInput } from "@/components/ui/search-input";
import { NewOwnerLauncher } from "@/components/owners/owner-create-sheet";
import { fullName, whatsappLink } from "@/lib/format";
import { todayDate, toDateInput } from "@/lib/dates";
import { ILLUSTRATIONS } from "@/lib/assets";

export const metadata: Metadata = { title: "Dueños" };

export default async function OwnersPage({ searchParams }: { searchParams: Promise<{ q?: string; segmento?: string }> }) {
  const { clinicId, clinic } = await requireStaff();
  const { q, segmento } = await searchParams;
  const [segments, total, plan, localities] = await Promise.all([listSegments(db, clinicId), db.owner.count({ where: { clinicId } }), getHealthPlan(db, clinicId), listLocalities(db, clinicId)]);
  const activeSegment = segments.find((s) => s.id === segmento);
  const owners = await listOwners(db, clinicId, q, activeSegment?.id);
  const href = (id?: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (id) p.set("segmento", id);
    return `/panel/duenos${p.size ? `?${p}` : ""}`;
  };
  const today = toDateInput(todayDate(clinic.timezone));

  return (
    <>
      <PageHeader
        title="Dueños"
        titleMuted={<><span className="tnum">{total}</span><span className="sr-only"> {total === 1 ? "familia registrada" : "familias registradas"}</span></>}
        actions={<NewOwnerLauncher autoOpen plan={plan} today={today} localities={localities} />}
      />
      {/* Búsqueda y segmentos: un panel de vidrio */}
      <div className="glass mb-4 flex flex-col gap-3 rounded-card p-3 sm:p-4 xl:flex-row xl:items-center">
        <SearchInput placeholder="Buscá por nombre, DNI, teléfono o mascota" className="w-full xl:max-w-md" />
        {segments.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 xl:ml-auto xl:justify-end" role="group" aria-label="Filtrar por segmento">
            <span className="mr-1 text-[13px] font-medium text-ink-2">Segmento</span>
            <Link href={href()} scroll={false} aria-current={!activeSegment ? "true" : undefined} className={chipClass(!activeSegment, "max-sm:h-10 max-sm:px-4")}>Todos</Link>
            {segments.map((s) => (
              <Link key={s.id} href={href(s.id)} scroll={false} aria-current={activeSegment?.id === s.id ? "true" : undefined} className={chipClass(activeSegment?.id === s.id, "max-sm:h-10 max-sm:px-4")}>
                <span aria-hidden className="size-2 rounded-full" style={{ background: s.color }} />
                {s.name} <span className={activeSegment?.id === s.id ? "tnum text-xs text-night-fg-2" : "tnum text-xs text-ink-3"}>{s.owners}</span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {owners.length === 0 ? (
        q || activeSegment ? (
          <Card><EmptyState icon={<SearchX strokeWidth={1.75} />} title="No encontramos a nadie" description={q ? `Nada coincide con “${q}”${activeSegment ? ` en el segmento ${activeSegment.name}` : ""}. Probá con otro nombre, el DNI o el nombre de la mascota.` : `Ningún cliente tiene el segmento ${activeSegment?.name}.`} /></Card>
        ) : (
          <Card><EmptyState illustration={ILLUSTRATIONS.emptyPets} title="Todavía no cargaste dueños" description="Empezá por el primero; después le sumás sus mascotas." action={<NewOwnerLauncher plan={plan} today={today} localities={localities} />} /></Card>
        )
      ) : (
        <ul className="glass divide-y divide-line overflow-hidden rounded-card">
          {owners.map((o, i) => {
            const wa = whatsappLink(o.phone, `Hola ${o.firstName}, te escribimos de ${clinic.name}.`);
            const pets = o.pets.map((p) => p.pet);
            return (
              <li key={o.id} className="rise group flex items-center gap-2 transition-colors duration-150 [@media(hover:hover)]:hover:bg-white/60" style={{ ["--i" as string]: Math.min(i, 8) }}>
                <Link href={`/panel/duenos/${o.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-3.5 pl-3 focus-visible:bg-sunken sm:gap-4 sm:pl-5">
                  <PersonAvatar name={fullName(o)} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2.5">
                      <span className="truncate font-semibold">{o.lastName}, {o.firstName}</span>
                      {o.segments.slice(0, 2).map(({ segment }) => <SegmentTag key={segment.id} name={segment.name} color={segment.color} className="hidden sm:inline-flex" />)}
                      {o.segments.length > 2 && <span className="tnum hidden text-xs text-ink-3 sm:inline">+{o.segments.length - 2}</span>}
                    </p>
                    <p className="tnum mt-0.5 truncate text-[13px] text-ink-3">{[o.phone, o.dni && `DNI ${o.dni}`].filter(Boolean).join(" · ") || "Sin datos de contacto"}</p>
                  </div>
                  {pets.length > 0 && (
                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="hidden max-w-[10rem] truncate text-[13px] text-ink-3 md:block">{pets.map((p) => p.name).join(", ")}</span>
                      <span className="flex -space-x-2.5" aria-label={`Mascotas: ${pets.map((p) => p.name).join(", ")}`}>
                        {pets.slice(0, 4).map((p) => (
                          <PetPhoto key={p.id} species={p.species} photoUrl={p.photoUrl} size="md" className="!size-10 !rounded-full ring-2 ring-surface-solid" />
                        ))}
                        {pets.length > 4 && <span className="tnum z-0 grid size-10 place-items-center rounded-full bg-sunken text-xs font-semibold text-ink-2 ring-2 ring-surface-solid">+{pets.length - 4}</span>}
                      </span>
                    </div>
                  )}
                </Link>
                <div className="flex shrink-0 items-center gap-1.5 pr-3 sm:pr-5">
                  {o.phone && (
                    <a href={`tel:${o.phone.replace(/[^\d+]/g, "")}`} aria-label={`Llamar a ${fullName(o)}`} className="pill-white grid size-10 place-items-center rounded-full text-ink-2 transition-[background-color,color,transform] duration-150 hover:bg-white hover:text-ink active:scale-95">
                      <Phone className="size-[18px]" strokeWidth={1.75} aria-hidden />
                    </a>
                  )}
                  {wa && (
                    <a href={wa} target="_blank" rel="noopener noreferrer" aria-label={`Escribir por WhatsApp a ${fullName(o)}`} className="pill-white grid size-10 place-items-center rounded-full text-[oklch(0.5_0.14_150)] transition-[background-color,transform] duration-150 hover:bg-white active:scale-95">
                      <MessageCircle className="size-[18px]" strokeWidth={1.75} aria-hidden />
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
