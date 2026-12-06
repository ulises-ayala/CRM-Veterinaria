"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CalendarClock, ClipboardPlus, Clock, LogIn, Thermometer } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PetPhoto } from "@/components/ui/pet-photo";
import { Segmented } from "@/components/ui/segmented";
import { useAutoRefresh, useNow } from "@/components/sala/use-auto-refresh";
import { checkInReservationAction } from "@/server/actions/stays";
import { ILLUSTRATIONS } from "@/lib/assets";
import { KENNEL_AREA_LABEL, KENNEL_AREAS, STAY_KIND_LABEL, type KennelArea, type StayEntryKind, type StayKind } from "@/lib/constants";
import { formatDate, formatTime } from "@/lib/dates";
import { cn, plural } from "@/lib/format";
import { canStay } from "@/lib/stays";
import type { DoseView, StayCardView } from "@/server/services/stay-queries";
import { DoseList } from "./dose-list";
import { EntryDialog } from "./entry-dialog";
import { DOSE_STYLE, KIND_ICON, relativeMinutes } from "./meta";

export interface KennelTile {
  id: string;
  name: string;
  area: string;
  size: string;
  stayId: string | null;
  petName: string | null;
}

type Filter = "all" | StayKind;
const nf = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });

function entryKindsFor(role: string, kind: StayKind): StayEntryKind[] {
  return (["VITALS", "NOTE", "MEDICATION", "FEEDING", "OBSERVATION"] as StayEntryKind[]).filter((k) => canStay(role, kind, "entry", k));
}

function StayCard({ s, now, tz, role, onEntry }: { s: StayCardView; now: number; tz: string; role: string; onEntry: (s: StayCardView) => void }) {
  const Icon = KIND_ICON[s.kind as StayKind];
  const canWrite = entryKindsFor(role, s.kind as StayKind).length > 0;
  const next = s.doses.find((d) => d.state !== "UPCOMING") ?? s.doses[0] ?? null;
  const urgent = s.alerts.length > 0 || s.overdueCount > 0;
  return (
    <li className={cn("flex flex-col rounded-card border bg-surface p-4 shadow-card", urgent ? "border-danger/40" : "border-line")}>
      <Link href={`/panel/internacion/${s.id}`} className="group flex items-start gap-3 rounded-control outline-offset-4">
        <PetPhoto species={s.species} photoUrl={s.photoUrl} name={s.petName} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="truncate font-display text-[19px] font-bold tracking-[-0.02em] group-hover:underline">{s.petName}</h3>
            <Badge tone={s.kind === "HOSPITALIZATION" ? "info" : "apricot"}><Icon className="size-3" aria-hidden /> {STAY_KIND_LABEL[s.kind as StayKind]}</Badge>
          </div>
          <p className="truncate text-[13px] text-ink-3">{s.ownerName ?? "Sin dueño"}{s.kennelName ? ` · ${s.kennelName}` : " · Sin jaula"}</p>
          {s.reason && <p className="mt-1 line-clamp-2 text-sm text-ink-2">{s.reason}</p>}
        </div>
        <div className="shrink-0 text-right">
          <p className="tnum font-display text-[22px] font-bold leading-none tracking-[-0.03em]">Día {s.dayNumber}</p>
          {s.expectedDischargeAt && <p className="mt-1 text-[12px] text-ink-3">sale {formatDate(new Date(s.expectedDischargeAt))}</p>}
        </div>
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {s.alerts.map((a) => <Badge key={a.kind} tone="danger"><AlertTriangle className="size-3" aria-hidden /> {a.label}</Badge>)}
        {s.overdueCount > 0 && <Badge tone="danger"><Clock className="size-3" aria-hidden /> {plural(s.overdueCount, "dosis atrasada", "dosis atrasadas")}</Badge>}
        {s.overdueCount === 0 && s.dueCount > 0 && <Badge tone="warn"><Clock className="size-3" aria-hidden /> {plural(s.dueCount, "dosis para ahora", "dosis para ahora")}</Badge>}
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-center">
        <div><dt className="text-[11px] uppercase tracking-[0.06em] text-ink-3">Temp.</dt><dd className="tnum text-sm font-semibold">{s.lastVitals?.temperatureC != null ? `${nf(s.lastVitals.temperatureC)} °C` : "—"}</dd></div>
        <div><dt className="text-[11px] uppercase tracking-[0.06em] text-ink-3">FC</dt><dd className="tnum text-sm font-semibold">{s.lastVitals?.heartRate != null ? `${s.lastVitals.heartRate} lpm` : "—"}</dd></div>
        <div><dt className="text-[11px] uppercase tracking-[0.06em] text-ink-3">FR</dt><dd className="tnum text-sm font-semibold">{s.lastVitals?.respRate != null ? `${s.lastVitals.respRate} rpm` : "—"}</dd></div>
      </dl>
      <p className="mt-2 text-[12.5px] text-ink-3">
        {s.lastVitals ? `Última toma ${relativeMinutes(s.lastVitals.at, now)}` : "Sin signos vitales todavía"}
        {next && <> · Próxima: <span className="font-medium text-ink-2">{next.drug}</span> {formatTime(new Date(next.scheduledFor), tz)}</>}
      </p>

      {canWrite && (
        <div className="mt-3">
          <Button variant="secondary" className="h-11 w-full sm:h-10" onClick={() => onEntry(s)}>
            <ClipboardPlus className="size-4" aria-hidden /> Nueva evolución
          </Button>
        </div>
      )}
    </li>
  );
}

function KennelMap({ kennels, filter }: { kennels: KennelTile[]; filter: Filter }) {
  const groups = KENNEL_AREAS.map((a) => ({ area: a, items: kennels.filter((k) => k.area === a) })).filter((g) => g.items.length > 0 && (filter === "all" || (filter === "BOARDING") === (g.area === "BOARDING")));
  if (groups.length === 0) return null;
  const free = groups.reduce((n, g) => n + g.items.filter((k) => !k.stayId).length, 0);
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  return (
    <section aria-label="Mapa de jaulas" className="mb-8">
      <h2 className="mb-3 flex items-baseline gap-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">
        Jaulas <span className="font-normal normal-case tracking-normal">{free} libres de {total}</span>
      </h2>
      <div className="space-y-3">
        {groups.map((g) => (
          <div key={g.area} className="flex flex-wrap items-start gap-x-4 gap-y-2">
            <p className="w-24 shrink-0 pt-2 text-[13px] font-semibold text-ink-2 max-sm:w-full max-sm:pt-0">{KENNEL_AREA_LABEL[g.area as KennelArea]}</p>
            <ul className="flex min-w-0 flex-1 flex-wrap gap-2">
              {g.items.map((k) => {
                const body = (
                  <>
                    <span className="block text-[13px] font-semibold">{k.name}</span>
                    <span className={cn("block max-w-[8.5rem] truncate text-[12px]", k.stayId ? "text-ink-2" : "text-ink-3")}>{k.petName ?? "Libre"}</span>
                  </>
                );
                return (
                  <li key={k.id}>
                    {k.stayId ? (
                      <Link href={`/panel/internacion/${k.stayId}`} className="block min-w-[5.5rem] rounded-control border border-brand-600/30 bg-brand-100 px-3 py-2 transition-colors hover:border-brand-600/60">{body}</Link>
                    ) : (
                      <div className="min-w-[5.5rem] rounded-control border border-dashed border-line-strong px-3 py-2">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Tablero: mapa de jaulas, pacientes en curso, dosis del día y reservas. Se refresca solo. */
export function StayBoard({
  cards,
  doses,
  kennels,
  role,
  serverNow,
  timeZone,
  canHospitalize,
}: {
  cards: StayCardView[];
  doses: DoseView[];
  kennels: KennelTile[];
  role: string;
  serverNow: number;
  timeZone: string;
  canHospitalize: boolean;
}) {
  const router = useRouter();
  useAutoRefresh(20_000);
  const now = useNow(serverNow);
  const [filter, setFilter] = React.useState<Filter>("all");
  const [entryFor, setEntryFor] = React.useState<StayCardView | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [, startTransition] = React.useTransition();

  const active = cards.filter((c) => c.status === "ACTIVE");
  const reserved = cards.filter((c) => c.status === "RESERVED");
  const shown = active.filter((c) => filter === "all" || c.kind === filter);
  const hosp = active.filter((c) => c.kind === "HOSPITALIZATION").length;
  const board = active.length - hosp;
  const canGive = role === "ADMIN" || role === "VET";
  const doseList = doses.filter((d) => filter === "all" || cards.find((c) => c.id === d.stayId)?.kind === filter);
  const overdue = doses.filter((d) => d.state === "OVERDUE").length;
  const entryKinds = entryFor ? entryKindsFor(role, entryFor.kind as StayKind) : [];

  function checkIn(s: StayCardView) {
    setBusy(s.id);
    startTransition(async () => {
      const res = await checkInReservationAction(s.id, s.kennelId);
      setBusy(null);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`${res.petName} ingresó a la guardería`);
      router.refresh();
    });
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Segmented<Filter>
          label="Qué mostrar"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: `Todo (${active.length})` },
            ...(canHospitalize || hosp > 0 ? [{ value: "HOSPITALIZATION" as const, label: `Internación (${hosp})` }] : []),
            { value: "BOARDING", label: `Guardería (${board})` },
          ]}
        />
        <p className="text-[13px] text-ink-3 max-sm:basis-full">Se actualiza sola.{overdue > 0 && <span className="ml-1 font-medium text-danger-ink">{plural(overdue, "dosis atrasada", "dosis atrasadas")}.</span>}</p>
      </div>

      <KennelMap kennels={kennels} filter={filter} />

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section aria-label="Pacientes">
          {shown.length === 0 ? (
            <EmptyState
              illustration={ILLUSTRATIONS.emptyPets}
              title={filter === "BOARDING" ? "No hay mascotas en la guardería" : filter === "HOSPITALIZATION" ? "No hay pacientes internados" : "No hay nadie internado ni en guardería"}
              description="Cuando ingrese alguien lo vas a ver acá, con su jaula, signos vitales y dosis."
              className="py-10"
            />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              {shown.map((s) => <StayCard key={s.id} s={s} now={now} tz={timeZone} role={role} onEntry={setEntryFor} />)}
            </ul>
          )}

          {reserved.length > 0 && filter !== "HOSPITALIZATION" && (
            <div className="mt-10">
              <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Reservas de guardería</h2>
              <ul className="divide-y divide-line rounded-card border border-line bg-surface">
                {reserved.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <PetPhoto species={r.species} photoUrl={r.photoUrl} name={r.petName} size="sm" />
                    <Link href={`/panel/internacion/${r.id}`} className="min-w-0 flex-1 hover:underline">
                      <span className="block truncate font-semibold">{r.petName}</span>
                      <span className="flex items-center gap-1.5 text-[13px] text-ink-3"><CalendarClock className="size-3.5" aria-hidden /> {formatDate(new Date(r.admittedAt))} {formatTime(new Date(r.admittedAt), timeZone)}{r.expectedDischargeAt ? ` a ${formatDate(new Date(r.expectedDischargeAt))}` : ""}{r.kennelName ? ` · ${r.kennelName}` : ""}</span>
                    </Link>
                    <Button variant="secondary" size="sm" loading={busy === r.id} onClick={() => checkIn(r)}><LogIn className="size-4" aria-hidden /> Ingresó</Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <aside aria-label="Dosis" className="max-xl:order-first xl:sticky xl:top-6 xl:self-start">
          <h2 className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">
            <Thermometer className="size-3.5" aria-hidden /> Dosis de hoy
            {overdue > 0 && <span className={cn("rounded-full px-2 py-0.5 text-[11px] normal-case tracking-normal", DOSE_STYLE.OVERDUE)}>{overdue} atrasadas</span>}
          </h2>
          <div className="rounded-card border border-line bg-surface p-3">
            <DoseList doses={doseList} now={now} timeZone={timeZone} canGive={canGive} showPet emptyText="No hay dosis pendientes en las próximas horas." />
          </div>
        </aside>
      </div>

      {entryFor && (
        <EntryDialog
          open
          onOpenChange={(o) => !o && setEntryFor(null)}
          stayId={entryFor.id}
          petName={entryFor.petName}
          allowedKinds={entryKinds}
          allowVitals={entryKinds.includes("VITALS")}
          defaultKind={entryKinds.includes("VITALS") ? "VITALS" : entryKinds[0]}
        />
      )}
    </>
  );
}
