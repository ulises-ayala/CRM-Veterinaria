import { AlertCircle, Bell, CalendarDays, CheckCircle2, ChevronRight, Home, MessageCircle, PawPrint, Settings, Syringe, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PetPhoto } from "@/components/ui/pet-photo";
import { petPhotoPath } from "@/lib/assets";
import { readableOn } from "@/lib/format";

/** Fragmento de la pantalla "A quién avisar" del panel (datos de ejemplo, fotos reales). */
export function ReminderListMock() {
  const rows = [
    { pet: "Thor", species: "DOG", what: "Antirrábica", when: "Vencida hace 12 días", tone: "danger" as const },
    { pet: "Mora", species: "CAT", what: "Triple felina", when: "Vencida hace 2 días", tone: "danger" as const },
    { pet: "Toby", species: "DOG", what: "Antirrábica", when: "En 4 días", tone: "warn" as const },
  ];
  return (
    <div className="rounded-card border border-line bg-surface p-4 shadow-pop" aria-hidden>
      <div className="flex items-center justify-between px-1 pb-3 pt-1">
        <p className="flex items-center gap-2 font-display text-lg font-semibold"><Bell className="size-[18px] text-brand-700" /> A quién avisar</p>
        <Badge tone="danger">3 vencidos</Badge>
      </div>
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.pet} className="flex items-center gap-3 py-2.5">
            <PetPhoto species={r.species} photoUrl={petPhotoPath(r.pet)} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{r.pet} · {r.what}</p>
              <p className={`truncate text-xs ${r.tone === "danger" ? "text-danger-ink" : "text-warn-ink"}`}>{r.when}</p>
            </div>
            <span className="inline-flex h-8 items-center gap-1.5 rounded-control border border-line-strong bg-surface px-2.5 text-[13px] font-medium">
              <MessageCircle className="size-3.5" /> Avisar
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Panel de gestión completo: sidebar `night`, números grandes y agenda con fotos (datos de ejemplo). */
export function PanelMock({ className }: { className?: string }) {
  const nav = [
    { Icon: Home, label: "Inicio", active: true },
    { Icon: PawPrint, label: "Mascotas" },
    { Icon: Users, label: "Dueños" },
    { Icon: CalendarDays, label: "Agenda" },
    { Icon: Bell, label: "Recordatorios" },
    { Icon: Settings, label: "Configuración" },
  ];
  const agenda = [
    { time: "09:30", pet: "Luna", species: "DOG", what: "Control anual" },
    { time: "10:15", pet: "Olivia", species: "CAT", what: "Vacuna triple felina" },
    { time: "11:00", pet: "Kiwi", species: "BIRD", what: "Revisión de pico" },
  ];
  return (
    <div className={`flex overflow-hidden rounded-card border border-line bg-paper shadow-pop ${className ?? ""}`} aria-hidden>
      <div className="hidden w-[168px] shrink-0 bg-night p-3.5 text-night-fg sm:block">
        <div className="flex items-center gap-2 pb-4 pt-1">
          <span className="grid size-7 place-items-center rounded-lg bg-brand text-brand-fg"><PawPrint className="size-4" strokeWidth={2.1} /></span>
          <span className="font-display text-[14px] font-semibold leading-tight">San Roque</span>
        </div>
        <ul className="space-y-0.5">
          {nav.map(({ Icon, label, active }) => (
            <li key={label} className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-medium ${active ? "bg-brand text-brand-fg" : "text-night-fg-2"}`}>
              <Icon className="size-4" /> {label}
            </li>
          ))}
        </ul>
      </div>
      <div className="min-w-0 flex-1 p-5">
        <p className="font-display text-[26px] font-semibold leading-none tracking-[-0.03em]">Buen día, Lucía</p>
        <div className="mt-4 grid grid-cols-3 divide-x divide-line border-y border-line py-3">
          {[["8", "turnos hoy"], ["14", "mascotas a avisar"], ["3", "vencidas"]].map(([n, l]) => (
            <div key={l} className="px-3 first:pl-0">
              <p className="display-num text-[34px]">{n}</p>
              <p className="mt-1 text-[11px] leading-tight text-ink-3">{l}</p>
            </div>
          ))}
        </div>
        <p className="mb-1 mt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Agenda de hoy</p>
        <ul className="divide-y divide-line">
          {agenda.map((a) => (
            <li key={a.pet} className="flex items-center gap-3 py-2">
              <span className="display-num w-12 text-[17px]">{a.time}</span>
              <PetPhoto species={a.species} photoUrl={petPhotoPath(a.pet)} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold">{a.pet}</p>
                <p className="truncate text-[11.5px] text-ink-3">{a.what}</p>
              </div>
              <Badge tone="brand">Agendado</Badge>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Celular con el portal del dueño (datos de ejemplo, fotos reales). `color` permite mostrar otra marca. */
export function PortalPhoneMock({ color, clinic = "Veterinaria San Roque", className }: { color?: string; clinic?: string; className?: string }) {
  const style = color ? ({ ["--brand" as string]: color, ["--brand-fg" as string]: readableOn(color) } as React.CSSProperties) : undefined;
  return (
    <div
      className={`${color ? "brand-scope " : ""}rounded-[2.4rem] border-[7px] border-night bg-paper p-3.5 shadow-pop ${className ?? ""}`}
      style={style}
      aria-hidden
    >
      <div className="flex items-center gap-2.5 px-1 pb-3 pt-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-night text-brand"><PawPrint className="size-[18px]" strokeWidth={2.1} /></span>
        <div className="min-w-0">
          <p className="truncate font-display text-[13.5px] font-semibold leading-tight">{clinic}</p>
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.08em] text-ink-3">Portal de mascotas</p>
        </div>
      </div>
      <p className="px-1 font-display text-[28px] font-semibold leading-[0.95] tracking-[-0.04em]">Buen día, Carolina</p>
      <div className="mt-3 space-y-3">
        {[
          { name: "Luna", species: "DOG", sub: "Golden Retriever", Icon: AlertCircle, box: "bg-danger-soft text-danger-ink", text: "A Luna le toca: Desparasitación" },
          { name: "Olivia", species: "CAT", sub: "Europeo común", Icon: CheckCircle2, box: "bg-ok-soft text-ok-ink", text: "Olivia está al día" },
        ].map((p) => (
          <div key={p.name} className="overflow-hidden rounded-card border border-line bg-surface">
            <PetPhoto species={p.species} photoUrl={petPhotoPath(p.name)} className="!h-24 !w-full !rounded-none" />
            <div className="p-3">
              <div className="flex items-center">
                <div className="flex-1"><p className="font-display text-[22px] font-semibold leading-none tracking-[-0.03em]">{p.name}</p><p className="mt-1 text-[11px] text-ink-2">{p.sub}</p></div>
                <ChevronRight className="size-4 text-ink-3" />
              </div>
              <div className={`mt-2 flex items-start gap-2 rounded-control px-2.5 py-2 ${p.box}`}>
                <p.Icon className="mt-0.5 size-4 shrink-0" />
                <p className="text-[11.5px] font-semibold leading-snug">{p.text}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-center gap-1.5 rounded-control bg-brand py-2.5 text-[12.5px] font-semibold text-brand-fg">
        <MessageCircle className="size-4" /> Escribinos
      </div>
    </div>
  );
}

export function VaccineChip() {
  return (
    <div className="flex items-center gap-2.5 rounded-card border border-line bg-surface px-4 py-3 text-sm shadow-pop" aria-hidden>
      <PetPhoto species="DOG" photoUrl={petPhotoPath("Luna")} size="sm" />
      <span><span className="font-semibold">Luna: antirrábica registrada.</span> <span className="text-ink-2">Próxima: 03/12/2027</span></span>
      <Syringe className="size-4 shrink-0 text-ok-ink" />
    </div>
  );
}
