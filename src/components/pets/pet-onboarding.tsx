"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarCheck2, Check, Phone, Plus, Search, SearchX, Syringe } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogFooter, SheetContent } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { PersonAvatar } from "@/components/ui/avatar";
import { PetPhoto } from "@/components/ui/pet-photo";
import { Segmented } from "@/components/ui/segmented";
import { SpeciesPicker } from "@/components/ui/species-picker";
import { Stepper } from "@/components/ui/stepper";
import { SEX_LABEL, SPECIES_LABEL, type Species } from "@/lib/constants";
import { birthDateFromAge } from "@/lib/birth";
import { addDays, formatDate, parseDateInput, toDateInput } from "@/lib/dates";
import { cn } from "@/lib/format";
import { healthItemSchema, newOwnerSchema, petDraftSchema, type RegisterPetPayload } from "@/lib/onboarding-schemas";
import { NewPetPhotoField } from "@/components/pets/pet-photo-picker";
import { uploadPetPhotoAction } from "@/server/actions/pet-photos";
import { recentOwnersAction, registerPetAction, searchOwnersAction } from "@/server/actions/onboarding";
import type { OwnerHit, PlanItem } from "@/server/services/onboarding";
import { suggestBreeds } from "./breeds";

const STEPS = ["Dueño", "Mascota", "Salud"];

export interface OwnerChoice {
  id: string;
  name: string;
  phone?: string | null;
}

export interface NewOwnerDraft {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  dni?: string;
  address?: string;
  locality?: string;
  notes?: string;
}

type Errors = Record<string, string | undefined>;
type SexValue = "MALE" | "FEMALE" | "";

function issuesToErrors(issues: { path: PropertyKey[]; message: string }[]): Errors {
  const out: Errors = {};
  for (const i of issues) {
    const key = String(i.path[0] ?? "form");
    out[key] ??= i.message;
  }
  return out;
}

const onlyDigits = (v: string, max = 3) => v.replace(/\D/g, "").slice(0, max);

function repeatLabel(days: number) {
  if (days === 365) return "Se repite cada año";
  if (days % 30 === 0) return `Se repite cada ${days === 30 ? "mes" : `${days / 30} meses`}`;
  return `Se repite cada ${days} días`;
}

/* ───────────────────────── Wizard ───────────────────────── */

function Wizard({
  plan,
  today,
  initialOwner,
  newOwnerDraft,
  registerDirty,
  onDone,
  onRequestClose,
}: {
  plan: PlanItem[];
  today: string;
  initialOwner?: OwnerChoice;
  newOwnerDraft?: NewOwnerDraft;
  registerDirty: (dirty: boolean) => void;
  onDone: () => void;
  onRequestClose: () => void;
}) {
  const router = useRouter();
  const preset = !!initialOwner || !!newOwnerDraft;
  const [step, setStep] = React.useState(preset ? 1 : 0);
  const [dir, setDir] = React.useState<"fwd" | "back">("fwd");
  const [errors, setErrors] = React.useState<Errors>({});
  const [pending, startTransition] = React.useTransition();
  const bodyRef = React.useRef<HTMLDivElement>(null);

  // Paso 1 — dueño
  const [ownerMode, setOwnerMode] = React.useState<"existing" | "new">(newOwnerDraft ? "new" : "existing");
  const [picked, setPicked] = React.useState<OwnerChoice | null>(initialOwner ?? null);
  const [query, setQuery] = React.useState("");
  const [hits, setHits] = React.useState<OwnerHit[] | null>(null);
  const [searching, setSearching] = React.useState(false);
  const [owner, setOwner] = React.useState<NewOwnerDraft>(
    newOwnerDraft ?? { firstName: "", lastName: "", phone: "", email: "", dni: "" },
  );

  // Paso 2 — mascota
  const [species, setSpecies] = React.useState<Species | null>(null);
  const [name, setName] = React.useState("");
  const [sex, setSex] = React.useState<SexValue>("");
  const [neutered, setNeutered] = React.useState(false);
  const [adopted, setAdopted] = React.useState(false);
  const [adoptedAt, setAdoptedAt] = React.useState("");
  const [ageMode, setAgeMode] = React.useState<"approx" | "exact">("approx");
  const [years, setYears] = React.useState("");
  const [months, setMonths] = React.useState("");
  const [exactDate, setExactDate] = React.useState("");
  const [breed, setBreed] = React.useState("");
  const [weight, setWeight] = React.useState("");
  // Foto opcional ya reducida: se sube después de crear la ficha.
  const [photo, setPhoto] = React.useState<File | null>(null);

  // Paso 3 — salud
  const [health, setHealth] = React.useState<Record<string, { on: boolean; date: string }>>({});

  const todayDate = React.useMemo(() => parseDateInput(today)!, [today]);

  const birthStr = React.useMemo(() => {
    if (ageMode === "exact") return exactDate;
    if (!years && !months) return "";
    return toDateInput(birthDateFromAge(todayDate, Number(years || 0), Number(months || 0)));
  }, [ageMode, exactDate, years, months, todayDate]);

  const planForSpecies = React.useMemo(
    () => (species ? plan.filter((p) => p.species.length === 0 || p.species.includes(species)) : []),
    [plan, species],
  );
  const chosen = planForSpecies.filter((p) => health[p.id]?.on);

  // Con datos cargados, cerrar (Esc, X, fuera) pide confirmación
  const dirty =
    (!preset && (!!picked || !!query || Object.values(owner).some(Boolean))) ||
    !!species || !!name || !!breed || !!weight || !!years || !!months || !!exactDate || chosen.length > 0;
  React.useEffect(() => registerDirty(dirty), [dirty, registerDirty]);

  // Foco al cambiar de paso
  React.useEffect(() => {
    const root = bodyRef.current;
    if (!root) return;
    const t = window.setTimeout(() => {
      const el =
        step === 0
          ? root.querySelector<HTMLElement>("input:not([type=hidden])")
          : step === 1
            ? root.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')
            : root.querySelector<HTMLElement>('input[type="checkbox"]');
      el?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(t);
  }, [step]);

  // Búsqueda de dueños (debounce + descarte de respuestas viejas)
  const searchSeq = React.useRef(0);
  React.useEffect(() => {
    const q = query.trim();
    const seq = ++searchSeq.current;
    if (!q) {
      // Sin texto: sugerimos los últimos clientes cargados (un clic y listo).
      setSearching(false);
      recentOwnersAction()
        .then((res) => { if (seq === searchSeq.current) setHits(res); })
        .catch(() => { if (seq === searchSeq.current) setHits(null); });
      return;
    }
    setSearching(true);
    const t = window.setTimeout(async () => {
      try {
        const res = await searchOwnersAction(q);
        if (seq === searchSeq.current) setHits(res);
      } catch {
        if (seq === searchSeq.current) setHits([]);
      } finally {
        if (seq === searchSeq.current) setSearching(false);
      }
    }, 180);
    return () => window.clearTimeout(t);
  }, [query]);

  function go(next: number) {
    setDir(next > step ? "fwd" : "back");
    setErrors({});
    setStep(next);
  }

  function validate(s: number): Errors {
    if (s === 0) {
      if (ownerMode === "existing") return picked ? {} : { ownerId: "Elegí el dueño o la dueña de la lista, o cargá uno nuevo." };
      const r = newOwnerSchema.safeParse(owner);
      return r.success ? {} : issuesToErrors(r.error.issues);
    }
    if (s === 1) {
      const r = petDraftSchema.safeParse({
        name,
        species: species ?? undefined,
        sex: sex || undefined,
        birthDate: birthStr || undefined,
        breed,
        weightKg: weight,
        neutered,
        adopted,
        adoptedAt: adopted ? adoptedAt || undefined : undefined,
      });
      const e: Errors = r.success ? {} : issuesToErrors(r.error.issues);
      if (ageMode === "approx" && (Number(years) > 40 || Number(months) > 11)) e.birthDate = "Revisá la edad: hasta 40 años y 11 meses.";
      if (birthStr && birthStr > today) e.birthDate = "La fecha de nacimiento no puede ser futura.";
      return e;
    }
    const e: Errors = {};
    for (const p of chosen) {
      const d = health[p.id].date;
      if (!healthItemSchema.safeParse({ eventTypeId: p.id, date: d }).success) e[`date-${p.id}`] = "Fecha inválida";
      else if (d > today) e[`date-${p.id}`] = "No puede ser futura";
    }
    return e;
  }

  function next() {
    const e = validate(step);
    if (Object.keys(e).length) {
      setErrors(e);
      const first = Object.keys(e)[0];
      window.setTimeout(() => bodyRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus(), 30);
      return;
    }
    if (step < 2) go(step + 1);
    else submit(chosen);
  }

  function submit(items: PlanItem[]) {
    const payload: RegisterPetPayload = {
      owner: ownerMode === "existing" && picked ? { mode: "existing", ownerId: picked.id } : { mode: "new", ...owner },
      pet: {
        name,
        species: species!,
        sex: sex as "MALE" | "FEMALE",
        birthDate: birthStr || undefined,
        breed,
        weightKg: weight,
        neutered,
        adopted,
        adoptedAt: adopted ? adoptedAt || undefined : undefined,
      },
      health: items.map((p) => ({ eventTypeId: p.id, date: health[p.id].date })),
    };
    startTransition(async () => {
      const res = await registerPetAction(payload);
      if (!res.ok) {
        toast.error(res.error);
        if (/email/i.test(res.error)) {
          setErrors({ email: res.error });
          go(0);
          setErrors({ email: res.error });
        } else setErrors({ form: res.error });
        return;
      }
      if (photo) {
        try {
          const fd = new FormData();
          fd.set("photo", photo);
          const up = await uploadPetPhotoAction(res.petId, fd);
          if (!up.ok) toast.error(`La ficha se creó, pero no pudimos guardar la foto: ${up.error}`);
        } catch {
          toast.error("La ficha se creó, pero no pudimos guardar la foto. Probá subirla desde la ficha.");
        }
      }
      toast.success(`${res.petName} ya tiene ficha`, {
        description: res.next ? `Próxima: ${res.next.title} el ${res.next.dueLabel}.` : "Registrá su primera vacuna o consulta cuando quieras.",
        icon: res.next ? <CalendarCheck2 className="size-5" strokeWidth={1.75} /> : undefined,
        duration: 6000,
      });
      onDone();
      router.push(`/panel/mascotas/${res.petId}`);
    });
  }

  function pickSpecies(s: Species) {
    if (s !== species) setBreed("");
    setSpecies(s);
    setErrors((e) => ({ ...e, species: undefined }));
  }

  function startNewFromQuery() {
    const q = query.trim();
    const words = q.split(/\s+/).filter((w) => w && !/^[\d+()-]+$/.test(w));
    const phone = /^[\d\s+()-]{6,}$/.test(q) ? q : "";
    setOwner((o) => ({ ...o, firstName: words[0] ?? "", lastName: words.slice(1).join(" "), phone: phone || o.phone }));
    setOwnerMode("new");
    window.setTimeout(() => bodyRef.current?.querySelector<HTMLElement>("input:not([type=hidden])")?.focus(), 60);
  }

  const petLine = [species && SPECIES_LABEL[species], breed.trim() || null, sex && SEX_LABEL[sex]].filter(Boolean).join(" · ");
  const ownerName = ownerMode === "existing" ? picked?.name : `${owner.firstName} ${owner.lastName}`.trim();
  const stepClass = dir === "fwd" ? "step-in" : "step-in-back";
  const suggestions = species ? suggestBreeds(species, breed) : [];

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        next();
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="px-6 pb-3 pt-1">
        <Stepper steps={STEPS} current={step} onStepClick={(i) => go(i)} />
      </div>

      <DialogBody>
        <div ref={bodyRef} key={step} className={stepClass}>
          {errors.form && (
            <p role="alert" className="mb-4 rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">
              {errors.form}
            </p>
          )}

          {/* ── Paso 1 · ¿De quién es? ── */}
          {step === 0 && (
            <div className="space-y-5 pb-2">
              <div>
                <h3 className="text-[26px] leading-tight">¿De quién es?</h3>
                <p className="mt-1 text-sm text-ink-3">Buscalo por nombre, DNI o teléfono. Si es la primera vez que viene, cargalo en un minuto.</p>
              </div>
              <Segmented
                label="Tipo de dueño"
                value={ownerMode}
                onChange={(m) => {
                  setOwnerMode(m);
                  setErrors({});
                }}
                options={[
                  { value: "existing", label: "Ya es cliente" },
                  { value: "new", label: "Dueño nuevo" },
                ]}
              />

              {ownerMode === "existing" ? (
                picked ? (
                  <div className="flex items-center gap-3.5 rounded-card glass p-3.5">
                    <PersonAvatar name={picked.name} size="lg" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate !whitespace-nowrap font-display text-xl font-semibold leading-tight">{picked.name}</p>
                      {picked.phone && (
                        <p className="tnum mt-0.5 flex items-center gap-1.5 text-sm text-ink-3">
                          <Phone className="size-3.5" aria-hidden strokeWidth={1.75} />
                          {picked.phone}
                        </p>
                      )}
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setPicked(null)}>
                      Cambiar
                    </Button>
                  </div>
                ) : (
                  <div>
                    <Field label="Buscar dueño" htmlFor="ob-search" error={errors.ownerId}>
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-ink-3" aria-hidden strokeWidth={1.75} />
                        <Input
                          id="ob-search"
                          data-field="ownerId"
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && query.trim() && hits && hits.length > 0) {
                              e.preventDefault();
                              setPicked({ id: hits[0].id, name: hits[0].name, phone: hits[0].phone });
                            }
                            if (e.key === "ArrowDown") {
                              e.preventDefault();
                              bodyRef.current?.querySelector<HTMLElement>("[data-hit]")?.focus();
                            }
                          }}
                          placeholder="Nombre, apellido, DNI o teléfono"
                          autoComplete="off"
                          aria-invalid={!!errors.ownerId}
                          className="pl-11"
                        />
                      </div>
                    </Field>
                    <div className="mt-2 min-h-[3rem]" aria-live="polite">
                      {hits && hits.length > 0 && !query.trim() && (
                        <p className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Clientes recientes</p>
                      )}
                      {hits && hits.length > 0 && (
                        <ul className="divide-y divide-line overflow-hidden rounded-card border border-line">
                          {hits.map((h) => (
                            <li key={h.id}>
                              <button
                                type="button"
                                data-hit
                                onClick={() => setPicked({ id: h.id, name: h.name, phone: h.phone })}
                                onKeyDown={(e) => {
                                  const li = e.currentTarget.closest("li");
                                  if (e.key === "ArrowDown") {
                                    e.preventDefault();
                                    li?.nextElementSibling?.querySelector<HTMLElement>("[data-hit]")?.focus();
                                  }
                                  if (e.key === "ArrowUp") {
                                    e.preventDefault();
                                    (li?.previousElementSibling?.querySelector<HTMLElement>("[data-hit]") ?? document.getElementById("ob-search"))?.focus();
                                  }
                                }}
                                className="flex w-full items-center gap-3 bg-surface px-3.5 py-2.5 text-left transition-colors hover:bg-sunken focus-visible:bg-sunken"
                              >
                                <PersonAvatar name={h.name} size="sm" />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-[15px] font-semibold">{h.name}</span>
                                  <span className="tnum block truncate text-[13px] text-ink-3">
                                    {[h.dni && `DNI ${h.dni}`, h.phone].filter(Boolean).join(" · ") || "Sin datos de contacto"}
                                  </span>
                                </span>
                                {h.pets.length > 0 && (
                                  <span className="flex -space-x-2">
                                    {h.pets.map((p) => (
                                      <PetPhoto key={p.name} species={p.species} photoUrl={p.photoUrl} size="sm" className="!size-7 !rounded-full ring-2 ring-surface" />
                                    ))}
                                  </span>
                                )}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      {query.trim() && hits && hits.length === 0 && !searching && (
                        <div className="flex flex-wrap items-center gap-3 rounded-card bg-sunken px-4 py-3.5 text-sm">
                          <SearchX className="size-5 shrink-0 text-ink-3" aria-hidden strokeWidth={1.75} />
                          <p className="min-w-0 flex-1 text-ink-2">No encontramos a nadie con “{query.trim()}”.</p>
                          <Button size="sm" variant="secondary" onClick={startNewFromQuery}>
                            Cargar dueño nuevo
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Nombre" htmlFor="ob-first" error={errors.firstName}>
                      <Input id="ob-first" data-field="firstName" value={owner.firstName} onChange={(e) => setOwner({ ...owner, firstName: e.target.value })} autoComplete="off" aria-invalid={!!errors.firstName} />
                    </Field>
                    <Field label="Apellido" htmlFor="ob-last" error={errors.lastName}>
                      <Input id="ob-last" data-field="lastName" value={owner.lastName} onChange={(e) => setOwner({ ...owner, lastName: e.target.value })} autoComplete="off" aria-invalid={!!errors.lastName} />
                    </Field>
                  </div>
                  <Field label="Teléfono / WhatsApp" htmlFor="ob-phone" error={errors.phone} hint="Con este número le avisás cuándo toca la próxima vacuna.">
                    <Input id="ob-phone" data-field="phone" type="tel" inputMode="tel" placeholder="+54 9 11 1234-5678" value={owner.phone} onChange={(e) => setOwner({ ...owner, phone: e.target.value })} autoComplete="off" aria-invalid={!!errors.phone} />
                  </Field>
                  <Field label="Email (opcional)" htmlFor="ob-email" error={errors.email} hint="Con el email puede entrar al portal y ver las vacunas y turnos de su mascota.">
                    <Input id="ob-email" data-field="email" type="email" spellCheck={false} placeholder="nombre@correo.com" value={owner.email ?? ""} onChange={(e) => setOwner({ ...owner, email: e.target.value })} autoComplete="off" aria-invalid={!!errors.email} />
                  </Field>
                  <Field label="DNI (opcional)" htmlFor="ob-dni" error={errors.dni}>
                    <Input id="ob-dni" data-field="dni" inputMode="numeric" value={owner.dni ?? ""} onChange={(e) => setOwner({ ...owner, dni: e.target.value })} autoComplete="off" className="tnum max-w-[200px]" />
                  </Field>
                </div>
              )}
            </div>
          )}

          {/* ── Paso 2 · La mascota ── */}
          {step === 1 && (
            <div className="space-y-6 pb-2">
              <div>
                <h3 className="text-[26px] leading-tight">La mascota</h3>
                <p className="mt-1 text-sm text-ink-3">
                  {ownerName ? (
                    <>
                      Mascota de <span className="font-medium text-ink-2">{ownerName}</span>.
                    </>
                  ) : (
                    "Contanos quién es."
                  )}
                </p>
              </div>

              <div>
                <p className="mb-2 text-[13px] font-medium text-ink-2">¿Qué especie es?</p>
                <SpeciesPicker value={species} onChange={pickSpecies} />
                {errors.species && (
                  <p role="alert" className="mt-1.5 text-[13px] text-danger-ink">
                    {errors.species}
                  </p>
                )}
              </div>

              <Field label="Nombre" htmlFor="ob-name" error={errors.name}>
                <Input id="ob-name" data-field="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Luna" autoComplete="off" aria-invalid={!!errors.name} className="h-12 text-lg" />
              </Field>

              <div>
                <p className="mb-2 text-[13px] font-medium text-ink-2">Sexo</p>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  <Segmented
                    label="Sexo"
                    value={sex}
                    onChange={(v) => {
                      setSex(v);
                      setErrors((e) => ({ ...e, sex: undefined }));
                    }}
                    options={[
                      { value: "FEMALE", label: SEX_LABEL.FEMALE },
                      { value: "MALE", label: SEX_LABEL.MALE },
                    ]}
                  />
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                    <input type="checkbox" checked={neutered} onChange={(e) => setNeutered(e.target.checked)} className="size-5 rounded accent-brand-700" />
                    {sex === "FEMALE" ? "Castrada" : sex === "MALE" ? "Castrado" : "Castrado/a"}
                  </label>
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                    <input type="checkbox" checked={adopted} onChange={(e) => setAdopted(e.target.checked)} className="size-5 rounded accent-brand-700" />
                    {sex === "FEMALE" ? "Adoptada" : sex === "MALE" ? "Adoptado" : "Adoptado/a"}
                  </label>
                  {adopted && (
                    <label className="flex items-center gap-2 text-[13px] text-ink-2">
                      <span>Desde</span>
                      <Input type="date" value={adoptedAt} max={today} onChange={(e) => setAdoptedAt(e.target.value)} aria-label="Fecha de adopción (opcional)" className="tnum h-9 w-[9.5rem]" />
                    </label>
                  )}
                </div>
                {errors.sex && (
                  <p role="alert" className="mt-1.5 text-[13px] text-danger-ink">
                    {errors.sex}
                  </p>
                )}
              </div>

              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[13px] font-medium text-ink-2">
                    Nacimiento <span className="font-normal text-ink-3">(opcional)</span>
                  </p>
                  <Segmented
                    size="sm"
                    label="Cómo cargar el nacimiento"
                    value={ageMode}
                    onChange={setAgeMode}
                    options={[
                      { value: "approx", label: "Edad aproximada" },
                      { value: "exact", label: "Fecha exacta" },
                    ]}
                  />
                </div>
                {ageMode === "approx" ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <div className="flex items-center gap-2">
                      <Input aria-label="Años" data-field="birthDate" inputMode="numeric" placeholder="0" value={years} onChange={(e) => setYears(onlyDigits(e.target.value, 2))} className="tnum !w-16 text-center" />
                      <span className="text-sm text-ink-2">años</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input aria-label="Meses" inputMode="numeric" placeholder="0" value={months} onChange={(e) => setMonths(onlyDigits(e.target.value, 2))} className="tnum !w-16 text-center" />
                      <span className="text-sm text-ink-2">meses</span>
                    </div>
                    {birthStr && !errors.birthDate && <span className="tnum text-[13px] text-ink-3">Nació cerca del {formatDate(parseDateInput(birthStr)!)}</span>}
                  </div>
                ) : (
                  <Input aria-label="Fecha de nacimiento" data-field="birthDate" type="date" max={today} value={exactDate} onChange={(e) => setExactDate(e.target.value)} className="tnum max-w-[200px]" />
                )}
                {errors.birthDate && (
                  <p role="alert" className="mt-1.5 text-[13px] text-danger-ink">
                    {errors.birthDate}
                  </p>
                )}
              </div>

              <div>
                <Field label="Raza" htmlFor="ob-breed" error={errors.breed} hint={suggestions.length ? "Elegí una sugerencia o escribí la que sea." : undefined}>
                  <Input id="ob-breed" data-field="breed" value={breed} onChange={(e) => setBreed(e.target.value)} placeholder={species ? "Ej: Mestizo" : "Elegí la especie primero"} autoComplete="off" />
                </Field>
                {suggestions.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Razas sugeridas">
                    {suggestions.map((b) => (
                      <Chip key={b} selected={breed.trim().toLowerCase() === b.toLowerCase()} onClick={() => setBreed(b)}>
                        {b}
                      </Chip>
                    ))}
                  </div>
                )}
              </div>

              <Field label="Peso (opcional)" htmlFor="ob-weight" error={errors.weightKg} hint="Si lo cargás, queda como primer punto de su curva de peso.">
                <div className="relative max-w-[180px]">
                  <Input id="ob-weight" data-field="weightKg" inputMode="decimal" placeholder="Ej: 12,4" value={weight} onChange={(e) => setWeight(e.target.value.replace(/[^\d.,]/g, "").slice(0, 6))} className="tnum pr-10" aria-invalid={!!errors.weightKg} />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-3">kg</span>
                </div>
              </Field>

              <NewPetPhotoField species={species} file={photo} onChange={setPhoto} disabled={pending} />
            </div>
          )}

          {/* ── Paso 3 · Salud ── */}
          {step === 2 && (
            <div className="space-y-6 pb-2">
              <div>
                <h3 className="text-[26px] leading-tight">¿Qué tiene aplicado {name.trim() || "la mascota"}?</h3>
                <p className="mt-1 text-sm text-ink-3">Marcá lo que ya se puso y cuándo fue la última vez. La próxima dosis y los avisos se agendan solos.</p>
              </div>

              {planForSpecies.length === 0 ? (
                <p className="rounded-card bg-sunken px-4 py-4 text-sm text-ink-2">
                  El plan sanitario de la clínica no tiene vacunas para {species ? SPECIES_LABEL[species].toLowerCase() : "esta especie"}. Podés registrar eventos desde su ficha.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {planForSpecies.map((p) => {
                    const st = health[p.id];
                    const on = !!st?.on;
                    const base = on && st.date && !errors[`date-${p.id}`] ? parseDateInput(st.date) : null;
                    return (
                      <li key={p.id} className={cn("rounded-card border bg-surface transition-colors duration-150", on ? "border-night" : "border-line hover:border-line-strong")}>
                        <label className="flex cursor-pointer items-center gap-3.5 px-4 py-3.5">
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={(e) => setHealth((h) => ({ ...h, [p.id]: { on: e.target.checked, date: h[p.id]?.date ?? today } }))}
                            className="size-5 shrink-0 rounded accent-brand-700"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] font-semibold leading-snug">{p.name}</span>
                            <span className="block text-[13px] text-ink-3">{repeatLabel(p.repeatEveryDays)}</span>
                          </span>
                          <Syringe className={cn("size-[18px] shrink-0", on ? "text-ink" : "text-ink-3/60")} aria-hidden strokeWidth={1.75} />
                        </label>
                        {on && (
                          <div className="step-in flex flex-wrap items-end gap-x-5 gap-y-2 border-t border-line px-4 pb-3.5 pt-3">
                            <Field label="Última aplicación" htmlFor={`ob-d-${p.id}`} error={errors[`date-${p.id}`]}>
                              <Input
                                id={`ob-d-${p.id}`}
                                data-field={`date-${p.id}`}
                                type="date"
                                max={today}
                                value={st.date}
                                onChange={(e) => setHealth((h) => ({ ...h, [p.id]: { ...h[p.id], date: e.target.value } }))}
                                className="tnum !w-[172px]"
                                aria-invalid={!!errors[`date-${p.id}`]}
                              />
                            </Field>
                            {base && (
                              <p className="tnum pb-2.5 text-sm text-brand-800">
                                <CalendarCheck2 className="mr-1.5 inline size-4 align-[-3px]" aria-hidden strokeWidth={1.75} />
                                Próxima: <span className="font-semibold">{formatDate(addDays(base, p.repeatEveryDays))}</span>
                              </p>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="flex items-center gap-4 rounded-card bg-sunken p-4">
                <PetPhoto species={species ?? "OTHER"} size="lg" className="!size-16 !rounded-2xl" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Resumen</p>
                  <p className="truncate !whitespace-nowrap font-display text-xl font-semibold leading-tight">{name.trim()}</p>
                  <p className="truncate text-[13px] text-ink-2">{petLine}</p>
                  <p className="truncate text-[13px] text-ink-3">
                    Dueño/a: {ownerName} · {chosen.length === 0 ? "sin vacunas cargadas por ahora" : `${chosen.length} ${chosen.length === 1 ? "aplicación cargada" : "aplicaciones cargadas"}`}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogBody>

      <DialogFooter className="flex-nowrap justify-between max-sm:px-4">
        <div>
          {step === 0 ? (
            <Button variant="ghost" onClick={onRequestClose}>
              Cancelar
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => go(step - 1)} disabled={pending}>
              <ArrowLeft className="size-4" aria-hidden strokeWidth={1.75} /> <span className="max-sm:sr-only">Atrás</span>
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2.5">
          {step === 2 && (
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => {
                setHealth({});
                submit([]);
              }}
            >
              Lo cargo después
            </Button>
          )}
          <Button type="submit" loading={pending}>
            {step === 2 ? (
              <>
                <Check className="size-4" aria-hidden strokeWidth={1.75} /> Crear ficha
              </>
            ) : (
              <>
                Continuar <ArrowRight className="size-4" aria-hidden strokeWidth={1.75} />
              </>
            )}
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}

/* ───────────────────────── Sheet + lanzador ───────────────────────── */

export function PetOnboardingSheet({
  open,
  onOpenChange,
  plan,
  today,
  initialOwner,
  newOwnerDraft,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  plan: PlanItem[];
  /** yyyy-MM-dd en la zona de la clínica */
  today: string;
  /** Dueño ya elegido: el flujo arranca en el paso 2. */
  initialOwner?: OwnerChoice;
  /** Dueño nuevo ya cargado (desde "Nuevo dueño"): arranca en el paso 2 y se crea al final. */
  newOwnerDraft?: NewOwnerDraft;
}) {
  const dirtyRef = React.useRef(false);
  const [confirm, setConfirm] = React.useState(false);
  const registerDirty = React.useCallback((d: boolean) => {
    dirtyRef.current = d;
  }, []);

  function requestClose() {
    if (dirtyRef.current) setConfirm(true);
    else onOpenChange(false);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : requestClose())}>
        <SheetContent title="Nueva mascota" description="Tres pasos cortos y queda lista la ficha.">
          <Wizard
            plan={plan}
            today={today}
            initialOwner={initialOwner}
            newOwnerDraft={newOwnerDraft}
            registerDirty={registerDirty}
            onRequestClose={requestClose}
            onDone={() => {
              dirtyRef.current = false;
              onOpenChange(false);
            }}
          />
        </SheetContent>
      </Dialog>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="¿Salir sin guardar?"
        description="Ya cargaste datos de esta mascota. Si salís ahora se pierden."
        confirmLabel="Salir y descartar"
        danger
        onConfirm={() => {
          setConfirm(false);
          dirtyRef.current = false;
          onOpenChange(false);
        }}
      />
    </>
  );
}

/**
 * Botón + hoja del alta guiada. `autoOpen`: se abre solo si la URL trae ?nuevo=1 (un solo lanzador por
 * página debería tenerlo). Al cerrar limpia el parámetro.
 */
export function NewPetLauncher({
  plan,
  today,
  initialOwner,
  autoOpen,
  trigger,
  label = "Nueva mascota",
  variant = "primary",
}: {
  plan: PlanItem[];
  today: string;
  initialOwner?: OwnerChoice;
  autoOpen?: boolean;
  trigger?: (open: () => void) => React.ReactNode;
  label?: string;
  variant?: "primary" | "secondary" | "soft" | "night";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const wantsOpen = !!autoOpen && params.get("nuevo") === "1";
  const [open, setOpen] = React.useState(wantsOpen);

  React.useEffect(() => {
    if (wantsOpen) setOpen(true);
  }, [wantsOpen]);

  function change(o: boolean) {
    setOpen(o);
    if (!o && params.get("nuevo")) {
      const next = new URLSearchParams(params.toString());
      next.delete("nuevo");
      router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
    }
  }

  return (
    <>
      {trigger ? (
        trigger(() => setOpen(true))
      ) : (
        <Button variant={variant} onClick={() => setOpen(true)}>
          <Plus className="size-4" aria-hidden strokeWidth={1.75} /> {label}
        </Button>
      )}
      <PetOnboardingSheet open={open} onOpenChange={change} plan={plan} today={today} initialOwner={initialOwner} />
    </>
  );
}
