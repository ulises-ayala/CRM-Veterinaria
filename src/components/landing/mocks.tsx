import { AlertCircle, Bell, CalendarCheck, Check, CheckCircle2, ChevronRight, MessageCircle, PawPrint, Syringe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PetPhoto } from "@/components/ui/pet-photo";
import { petPhotoPath } from "@/lib/assets";
import { cn } from "@/lib/format";

/** Burbuja estilo WhatsApp: `clinic` (blanca, entrante) o `reply` (verde, saliente). */
export function WaBubble({ from, children, className }: { from: "clinic" | "reply"; children: React.ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "w-fit max-w-[19rem] px-3.5 py-2.5 text-[14px] leading-snug shadow-pop",
        from === "clinic" ? "rounded-2xl rounded-bl-md bg-white text-ink" : "rounded-2xl rounded-br-md bg-[#d9fdd3] text-[#0b2e13]",
        className,
      )}
    >
      {children}
      <span className="ml-2 inline-flex translate-y-[3px] items-center gap-0.5 align-baseline text-[10.5px] text-ink-3">
        {from === "clinic" ? "10:42" : "10:44"}
        {from === "reply" && <Check className="size-3 text-[#34a0d8]" strokeWidth={3} aria-hidden />}
      </span>
    </p>
  );
}

/** Ficha de mascota (paso 1 de la sección para la clínica). */
export function PetFileMock({ className }: { className?: string }) {
  const events = [
    { icon: Syringe, what: "Antirrábica", date: "12/03/2026" },
    { icon: Syringe, what: "Desparasitación", date: "20/09/2026" },
    { icon: PawPrint, what: "Control anual", date: "12/03/2026" },
  ];
  return (
    <div className={cn("overflow-hidden rounded-card border border-line bg-surface text-ink shadow-pop", className)} aria-hidden>
      <div className="grid sm:grid-cols-[190px_1fr]">
        <PetPhoto species="DOG" photoUrl={petPhotoPath("Luna")} className="!h-52 !w-full !rounded-none sm:!h-full" />
        <div className="p-5">
          <p className="display-num text-[44px] tracking-[-0.045em]">Luna</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge>Golden Retriever</Badge>
            <Badge>3 años</Badge>
            <Badge>28 kg</Badge>
            <Badge tone="ok" dot>Al día</Badge>
          </div>
          <p className="mb-1 mt-5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Línea de tiempo</p>
          <ul className="divide-y divide-line">
            {events.map((e) => (
              <li key={e.what} className="flex items-center gap-3 py-2">
                <span className="grid size-7 place-items-center rounded-lg bg-brand-100 text-brand-800"><e.icon className="size-3.5" /></span>
                <span className="flex-1 text-[13px] font-semibold">{e.what}</span>
                <span className="tnum text-[12px] text-ink-3">{e.date}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** Plan sanitario con la próxima fecha calculada (paso 2). */
export function PlanMock({ className }: { className?: string }) {
  const plan = [
    { name: "Antirrábica", every: "cada 12 meses", next: "12/03/2027", fresh: true },
    { name: "Séxtuple", every: "cada 12 meses", next: "12/03/2027", fresh: false },
    { name: "Desparasitación", every: "cada 3 meses", next: "20/12/2026", fresh: false },
    { name: "Control anual", every: "cada 12 meses", next: "12/03/2027", fresh: false },
  ];
  return (
    <div className={cn("rounded-card border border-line bg-surface p-5 text-ink shadow-pop", className)} aria-hidden>
      <p className="font-display text-lg font-semibold">Plan sanitario · Perros</p>
      <div className="mt-3 flex items-start gap-3 rounded-control bg-ok-soft p-3 text-ok-ink">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
        <p className="text-[13px] font-semibold leading-snug">Registraste la antirrábica de Luna. Próxima dosis agendada para el 12/03/2027.</p>
      </div>
      <ul className="mt-2 divide-y divide-line">
        {plan.map((p) => (
          <li key={p.name} className="flex items-center gap-3 py-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-sunken text-ink-2"><Syringe className="size-4" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold">{p.name}</p>
              <p className="text-[12px] text-ink-3">{p.every}</p>
            </div>
            <span className="text-right">
              <span className="block text-[10.5px] uppercase tracking-[0.06em] text-ink-3">Próxima</span>
              <span className={cn("tnum text-[13px] font-semibold", p.fresh && "text-ok-ink")}>{p.next}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Mensaje de WhatsApp listo para enviar (se suma al listado en el paso 3). */
export function SendMock({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-card border border-line bg-surface p-5 text-ink shadow-pop", className)} aria-hidden>
      <p className="flex items-center gap-2 font-display text-lg font-semibold"><MessageCircle className="size-[18px] text-brand-700" /> Avisar a Carolina</p>
      <div className="mt-3 rounded-control bg-[#efeae2] p-3">
        <WaBubble from="clinic" className="!shadow-none">Hola Carolina 👋 A Luna le toca la antirrábica el 12/03. ¿Te reservamos turno?</WaBubble>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <p className="text-[12px] text-ink-3">El mensaje sale escrito. Solo apretás enviar.</p>
        <span className="inline-flex h-9 items-center gap-1.5 rounded-control bg-brand px-3.5 text-[13px] font-semibold text-brand-fg"><MessageCircle className="size-4" /> Enviar</span>
      </div>
    </div>
  );
}

/** Celular del dueño con la mascota "al día" (sección para dueños). */
export function OwnerPhone({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-[2.4rem] border-[7px] border-[color-mix(in_oklch,var(--night)_70%,black)] bg-paper p-3.5 text-ink shadow-pop", className)} aria-hidden>
      <div className="flex items-center gap-2.5 px-1 pb-3 pt-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-night text-brand"><PawPrint className="size-[18px]" strokeWidth={2.1} /></span>
        <div className="min-w-0">
          <p className="truncate font-display text-[13.5px] font-semibold leading-tight">Veterinaria San Roque</p>
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.08em] text-ink-3">Portal de mascotas</p>
        </div>
      </div>
      <div className="overflow-hidden rounded-card border border-line bg-surface">
        <PetPhoto species="DOG" photoUrl={petPhotoPath("Luna")} className="!h-44 !w-full !rounded-none" />
        <div className="p-3.5">
          <div className="flex items-center">
            <div className="flex-1"><p className="font-display text-[28px] font-semibold leading-none tracking-[-0.04em]">Luna</p><p className="mt-1 text-[11.5px] text-ink-2">Golden Retriever · 3 años</p></div>
            <ChevronRight className="size-4 text-ink-3" />
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-control bg-ok-soft px-2.5 py-2 text-ok-ink">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            <p className="text-[12.5px] font-semibold leading-snug">Luna está al día</p>
          </div>
          <div className="mt-2 flex items-center gap-2.5 px-0.5 text-[12px] text-ink-2">
            <CalendarCheck className="size-4 shrink-0 text-brand-700" />
            <span>Próxima: <b className="font-semibold text-ink">Antirrábica</b> · <span className="tnum">12/03/2027</span></span>
          </div>
        </div>
      </div>
      <div className="mt-3 overflow-hidden rounded-card border border-line bg-surface p-3">
        <p className="flex items-center gap-2 text-[12.5px] font-semibold"><AlertCircle className="size-4 text-warn-ink" /> Olivia: desparasitación en 4 días</p>
      </div>
      <div className="mt-3 flex items-center justify-center gap-1.5 rounded-control bg-brand py-2.5 text-[12.5px] font-semibold text-brand-fg">
        <MessageCircle className="size-4" /> Escribinos
      </div>
    </div>
  );
}

/** Tarjeta de recordatorio prolija para el panel "Con Huella". */
export function TidyReminder({ pet, species, what, when, tone }: { pet: string; species: string; what: string; when: string; tone: "danger" | "warn" | "ok" }) {
  return (
    <div className="flex items-center gap-3 rounded-card border border-line bg-surface p-3 text-ink">
      <PetPhoto species={species} photoUrl={petPhotoPath(pet)} size="md" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold">{pet} · {what}</p>
        <p className={cn("truncate text-[12.5px]", tone === "danger" ? "text-danger-ink" : tone === "warn" ? "text-warn-ink" : "text-ok-ink")}>{when}</p>
      </div>
      <span className="hidden h-8 items-center gap-1.5 rounded-control bg-brand px-2.5 text-[12.5px] font-semibold text-brand-fg sm:inline-flex">
        <Bell className="size-3.5" /> Avisar
      </span>
    </div>
  );
}
