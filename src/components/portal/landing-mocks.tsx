import { AlertCircle, Bell, CheckCircle2, ChevronRight, Dog, Cat, MessageCircle, PawPrint, Syringe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { readableOn } from "@/lib/format";

/** Fragmento de la pantalla "A quién avisar" del panel (datos de ejemplo). */
export function ReminderListMock() {
  const rows = [
    { pet: "Thor", what: "Antirrábica", owner: "Martín Giménez", when: "Vencida hace 12 días", tone: "danger" as const, Icon: Dog },
    { pet: "Mora", what: "Triple felina", owner: "Valeria Acosta", when: "Vencida hace 2 días", tone: "danger" as const, Icon: Cat },
    { pet: "Toby", what: "Antirrábica", owner: "Federico Sosa", when: "En 4 días", tone: "warn" as const, Icon: Dog },
  ];
  return (
    <div className="rounded-[1.4rem] border border-line bg-surface p-4 shadow-lg" aria-hidden>
      <div className="flex items-center justify-between px-1.5 pb-3 pt-1">
        <p className="flex items-center gap-2 font-display text-lg font-semibold"><Bell className="size-[18px] text-brand" /> A quién avisar</p>
        <Badge tone="danger">3 vencidos</Badge>
      </div>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.pet} className="flex items-center gap-3 rounded-[0.95rem] bg-paper px-3 py-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-[0.8rem] bg-sunken text-ink-2"><r.Icon className="size-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{r.pet} · {r.what}</p>
              <p className={`truncate text-xs ${r.tone === "danger" ? "text-danger-ink" : "text-warn-ink"}`}>{r.when}</p>
            </div>
            <span className="inline-flex h-8 items-center gap-1.5 rounded-[0.5rem] border border-line-strong bg-surface px-2.5 text-[13px] font-medium shadow-xs">
              <MessageCircle className="size-3.5" /> Avisar
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Celular con el portal del dueño (datos de ejemplo). `color` permite mostrar otra marca. */
export function PortalPhoneMock({ color, clinic = "Veterinaria San Roque", className }: { color?: string; clinic?: string; className?: string }) {
  const style = color ? ({ ["--brand" as string]: color, ["--brand-fg" as string]: readableOn(color) } as React.CSSProperties) : undefined;
  return (
    <div
      className={`${color ? "brand-scope " : ""}rounded-[2.4rem] border-[7px] border-ink bg-paper p-3.5 shadow-lg ${className ?? ""}`}
      style={style}
      aria-hidden
    >
      <div className="flex items-center gap-2.5 px-1 pb-3 pt-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-[0.7rem] bg-brand text-brand-fg"><PawPrint className="size-[18px]" strokeWidth={2.1} /></span>
        <div className="min-w-0">
          <p className="truncate font-display text-[13.5px] font-semibold leading-tight">{clinic}</p>
          <p className="text-[10.5px] text-ink-2">Portal de mascotas</p>
        </div>
      </div>
      <p className="px-1 font-display text-[22px] font-semibold leading-tight">Buen día, Carolina</p>
      <div className="mt-3 space-y-2.5">
        <div className="rounded-[1.1rem] border border-line bg-surface p-3 shadow-sm">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-[0.8rem] bg-[oklch(0.93_0.05_65)] text-[oklch(0.42_0.09_55)]"><Dog className="size-5" /></span>
            <div className="flex-1"><p className="font-display text-lg font-semibold leading-none">Luna</p><p className="mt-1 text-[11px] text-ink-2">Golden Retriever</p></div>
            <ChevronRight className="size-4 text-ink-3" />
          </div>
          <div className="mt-2.5 flex items-start gap-2 rounded-[0.7rem] bg-danger-soft px-2.5 py-2 text-danger-ink">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <p className="text-[11.5px] font-semibold leading-snug">A Luna le toca: Desparasitación externa</p>
          </div>
        </div>
        <div className="rounded-[1.1rem] border border-line bg-surface p-3 shadow-sm">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-[0.8rem] bg-[oklch(0.93_0.04_20)] text-[oklch(0.45_0.11_25)]"><Cat className="size-5" /></span>
            <div className="flex-1"><p className="font-display text-lg font-semibold leading-none">Olivia</p><p className="mt-1 text-[11px] text-ink-2">Europeo común</p></div>
            <ChevronRight className="size-4 text-ink-3" />
          </div>
          <div className="mt-2.5 flex items-start gap-2 rounded-[0.7rem] bg-ok-soft px-2.5 py-2 text-ok-ink">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            <p className="text-[11.5px] font-semibold leading-snug">Olivia está al día</p>
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-1.5 rounded-[0.9rem] bg-brand py-2.5 text-[12.5px] font-semibold text-brand-fg">
        <MessageCircle className="size-4" /> Escribinos
      </div>
    </div>
  );
}

export function VaccineChip() {
  return (
    <div className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface px-4 py-3 text-sm shadow-md" aria-hidden>
      <span className="grid size-8 place-items-center rounded-lg bg-ok-soft text-ok-ink"><Syringe className="size-4" /></span>
      <span><span className="font-semibold">Antirrábica registrada.</span> <span className="text-ink-2">Próxima dosis: 03/12/2027</span></span>
    </div>
  );
}
