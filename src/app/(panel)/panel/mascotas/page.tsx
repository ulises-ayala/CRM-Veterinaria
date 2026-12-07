import type { Metadata } from "next";
import Link from "next/link";
import { SearchX, SlidersHorizontal, X } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { listPets } from "@/server/services/pets";
import { getHealthPlan } from "@/server/services/onboarding";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchInput } from "@/components/ui/search-input";
import { chipClass } from "@/components/ui/chip-class";
import { PetCard } from "@/components/pets/pet-card";
import { NewPetLauncher } from "@/components/pets/pet-onboarding";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/field";
import { advancedCount, parsePetFilters, type PetFilters } from "@/lib/pet-search";
import { SEX_LABEL, SPECIES, SPECIES_LABEL, SPECIES_PLURAL, type Sex, type Species } from "@/lib/constants";
import { todayDate, toDateInput } from "@/lib/dates";
import { reminderUrgency } from "@/lib/reminders";
import { ILLUSTRATIONS } from "@/lib/assets";

export const metadata: Metadata = { title: "Mascotas" };

type SP = Record<string, string | string[] | undefined>;

const FILTER_KEYS = ["species", "breed", "sex", "edadMin", "edadMax", "color", "chip", "castrado", "adoptado", "dueno", "direccion", "telefono"] as const;

function filterChips(f: PetFilters): Array<{ key: (typeof FILTER_KEYS)[number][]; label: string }> {
  const out: Array<{ key: (typeof FILTER_KEYS)[number][]; label: string }> = [];
  if (f.sex) out.push({ key: ["sex"], label: SEX_LABEL[f.sex as Sex] });
  if (f.breed) out.push({ key: ["breed"], label: `Raza: ${f.breed}` });
  if (f.ageMin != null || f.ageMax != null) {
    out.push({ key: ["edadMin", "edadMax"], label: f.ageMin != null && f.ageMax != null ? `Edad: ${f.ageMin} a ${f.ageMax} años` : f.ageMin != null ? `Edad: desde ${f.ageMin} años` : `Edad: hasta ${f.ageMax} años` });
  }
  if (f.color) out.push({ key: ["color"], label: `Color: ${f.color}` });
  if (f.microchip) out.push({ key: ["chip"], label: `Microchip: ${f.microchip}` });
  if (f.neutered !== undefined) out.push({ key: ["castrado"], label: f.neutered ? "Castrados" : "Sin castrar" });
  if (f.adopted !== undefined) out.push({ key: ["adoptado"], label: f.adopted ? "Adoptados" : "No adoptados" });
  if (f.ownerName) out.push({ key: ["dueno"], label: `Dueño: ${f.ownerName}` });
  if (f.ownerAddress) out.push({ key: ["direccion"], label: `Dirección: ${f.ownerAddress}` });
  if (f.ownerPhone) out.push({ key: ["telefono"], label: `Teléfono: ${f.ownerPhone}` });
  return out;
}

export default async function PetsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { clinicId, clinic } = await requireStaff();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const filters = parsePetFilters(sp);
  const activeSpecies = SPECIES.find((s) => s === filters.species);
  const nAdvanced = advancedCount(filters);
  const today = todayDate(clinic.timezone);

  const [pets, counts, plan] = await Promise.all([
    listPets(db, clinicId, { q, filters, today }),
    db.pet.groupBy({ by: ["species"], where: { clinicId }, _count: true }),
    getHealthPlan(db, clinicId),
  ]);
  const total = counts.reduce((n, c) => n + c._count, 0);
  const countOf = (s: string) => counts.find((c) => c.species === s)?._count ?? 0;
  /** URL con los filtros actuales, quitando `drop` y fijando `set`. */
  const href = (drop: readonly string[] = [], set: Record<string, string> = {}) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    for (const k of FILTER_KEYS) {
      const v = sp[k];
      if (typeof v === "string" && v && !drop.includes(k)) p.set(k, v);
    }
    for (const [k, v] of Object.entries(set)) p.set(k, v);
    return `/panel/mascotas${p.size ? `?${p}` : ""}`;
  };
  const chips = filterChips(filters);
  const filtered = !!q || !!activeSpecies || nAdvanced > 0;
  const filters_ = [{ key: undefined as string | undefined, label: "Todas", n: total }, ...SPECIES.filter((s) => countOf(s) > 0).map((s) => ({ key: s as string | undefined, label: SPECIES_PLURAL[s], n: countOf(s) }))];
  const val = (k: (typeof FILTER_KEYS)[number]) => (typeof sp[k] === "string" ? (sp[k] as string) : "");

  return (
    <>
      <PageHeader
        title="Mascotas"
        titleMuted={<><span className="tnum">{total}</span><span className="sr-only"> {total === 1 ? "paciente" : "pacientes"}</span></>}
        actions={<NewPetLauncher autoOpen plan={plan} today={toDateInput(today)} />}
      />
      <div className="mb-4 space-y-4">
        {/* Barra de búsqueda y filtros: un solo panel de vidrio */}
        <div className="glass rounded-card">
          <div className="flex flex-col gap-3 p-3 sm:p-4 xl:flex-row xl:items-center">
            <SearchInput placeholder="Buscá por nombre, raza o dueño" className="w-full xl:max-w-md" />
            <div className="flex flex-wrap gap-2 xl:ml-auto xl:justify-end" role="group" aria-label="Filtrar por especie">
              {filters_.map((f) => {
                const active = f.key === activeSpecies;
                return (
                  <Link key={f.label} href={f.key ? href(["species"], { species: f.key }) : href(["species"])} scroll={false} aria-current={active ? "true" : undefined} className={chipClass(active, "max-sm:h-10 max-sm:px-4")}>
                    {f.label} <span className={active ? "tnum text-xs text-night-fg-2" : "tnum text-xs text-ink-3"}>{f.n}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <details open={nAdvanced > 0 || sp.avanzada === "1"} className="group border-t border-line">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 rounded-b-card px-4 py-3 text-sm font-medium text-ink-2 transition-colors hover:text-ink group-open:rounded-none sm:px-5 [&::-webkit-details-marker]:hidden">
            <span className="pill-white grid size-8 place-items-center rounded-full text-ink-2"><SlidersHorizontal className="size-4" strokeWidth={1.75} aria-hidden /></span> Búsqueda avanzada
            {nAdvanced > 0 && <span className="tnum grid h-5 min-w-5 place-items-center rounded-full bg-night px-1.5 text-xs text-night-fg">{nAdvanced}</span>}
            <span className="ml-auto truncate text-xs font-normal text-ink-3 group-open:hidden max-sm:hidden">Raza, edad, color, microchip, dueño…</span>
          </summary>
          <form method="get" action="/panel/mascotas" className="border-t border-line px-4 pb-5 pt-4 sm:px-5">
            {q && <input type="hidden" name="q" value={q} />}
            <input type="hidden" name="avanzada" value="1" />
            <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Especie" htmlFor="f-species">
                <Select id="f-species" name="species" defaultValue={val("species")}>
                  <option value="">Todas</option>
                  {SPECIES.map((s) => <option key={s} value={s}>{SPECIES_LABEL[s as Species]}</option>)}
                </Select>
              </Field>
              <Field label="Raza" htmlFor="f-breed"><Input id="f-breed" name="breed" defaultValue={val("breed")} placeholder="Ej: Labrador" /></Field>
              <Field label="Sexo" htmlFor="f-sex">
                <Select id="f-sex" name="sex" defaultValue={val("sex")}>
                  <option value="">Cualquiera</option>
                  <option value="FEMALE">{SEX_LABEL.FEMALE}</option>
                  <option value="MALE">{SEX_LABEL.MALE}</option>
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Edad desde (años)" htmlFor="f-edad-min"><Input id="f-edad-min" name="edadMin" type="number" min={0} max={40} inputMode="numeric" defaultValue={val("edadMin")} className="tnum" /></Field>
                <Field label="Hasta (años)" htmlFor="f-edad-max"><Input id="f-edad-max" name="edadMax" type="number" min={0} max={40} inputMode="numeric" defaultValue={val("edadMax")} className="tnum" /></Field>
              </div>
              <Field label="Color / pelaje" htmlFor="f-color"><Input id="f-color" name="color" defaultValue={val("color")} /></Field>
              <Field label="Microchip" htmlFor="f-chip"><Input id="f-chip" name="chip" inputMode="numeric" defaultValue={val("chip")} className="tnum" /></Field>
              <Field label="Castración" htmlFor="f-castrado">
                <Select id="f-castrado" name="castrado" defaultValue={val("castrado")}>
                  <option value="">Indistinto</option>
                  <option value="1">Castrados</option>
                  <option value="0">Sin castrar</option>
                </Select>
              </Field>
              <Field label="Adopción" htmlFor="f-adoptado">
                <Select id="f-adoptado" name="adoptado" defaultValue={val("adoptado")}>
                  <option value="">Indistinto</option>
                  <option value="1">Adoptados</option>
                  <option value="0">No adoptados</option>
                </Select>
              </Field>
              <Field label="Nombre del dueño" htmlFor="f-dueno"><Input id="f-dueno" name="dueno" defaultValue={val("dueno")} placeholder="Nombre o apellido" /></Field>
              <Field label="Dirección del dueño" htmlFor="f-dir"><Input id="f-dir" name="direccion" defaultValue={val("direccion")} placeholder="Calle o barrio" /></Field>
              <Field label="Teléfono del dueño" htmlFor="f-tel"><Input id="f-tel" name="telefono" inputMode="tel" defaultValue={val("telefono")} className="tnum" /></Field>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <Button type="submit"><SlidersHorizontal className="size-4" strokeWidth={1.75} aria-hidden /> Buscar</Button>
              {filtered && <Link href="/panel/mascotas?avanzada=1" className="text-sm font-medium text-ink-3 underline-offset-4 hover:text-ink hover:underline">Limpiar filtros</Link>}
            </div>
          </form>
          </details>
        </div>

        {(chips.length > 0 || filtered) && (
          <div className="flex flex-wrap items-center gap-2" aria-live="polite">
            <p className="tnum mr-1 text-[13px] text-ink-2"><span className="font-semibold">{pets.length}</span> {pets.length === 1 ? "resultado" : "resultados"}</p>
            {chips.map((c) => (
              <Link key={c.label} href={href(c.key)} scroll={false} aria-label={`Quitar filtro ${c.label}`} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand-100 pl-3 pr-2.5 text-xs font-medium text-brand-800 transition-colors hover:bg-brand-200 max-sm:h-10">
                {c.label} <X className="size-3" aria-hidden strokeWidth={1.75} />
              </Link>
            ))}
          </div>
        )}
      </div>

      {pets.length === 0 ? (
        filtered ? (
          <Card><EmptyState icon={<SearchX strokeWidth={1.75} />} title="No hay mascotas con ese filtro" description="Probá con menos filtros, otro rango de edad o buscá por el nombre del dueño." /></Card>
        ) : (
          <Card>
            <EmptyState
              illustration={ILLUSTRATIONS.emptyPets}
              title="Todavía no hay mascotas"
              description="Creá la primera ficha para empezar a registrar vacunas."
              action={<NewPetLauncher plan={plan} today={toDateInput(today)} />}
            />
          </Card>
        )
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {pets.map((p, i) => {
            const next = p.reminders[0];
            const main = p.owners[0]?.owner;
            return (
              <PetCard
                key={p.id}
                index={i}
                pet={p}
                today={today}
                ownerLine={main ? `${main.firstName} ${main.lastName}` : undefined}
                next={next ? { title: next.title, dueDate: next.dueDate, urgency: reminderUrgency(next.dueDate, today, clinic.reminderLeadDays) } : null}
              />
            );
          })}
        </div>
      )}
    </>
  );
}
