import { Check, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PetPhoto } from "@/components/ui/pet-photo";
import { petPhotoPath } from "@/lib/assets";
import { cn } from "@/lib/format";
import { WaBubble } from "./mocks";
import { Container, Sheet, SheetHeader } from "./sheet";

function Checklist() {
  const items = [
    ["Nombre y logo de la clínica", true],
    ["Color de la marca", true],
    ["Plan sanitario con 6 vacunas", true],
    ["Invitar al equipo", false],
  ] as const;
  return (
    <ul className="w-full max-w-md space-y-2 rounded-card bg-paper p-4 text-ink" aria-hidden>
      {items.map(([t, done]) => (
        <li key={t} className="flex items-center gap-3 rounded-control bg-surface px-3 py-2.5 text-[14px] font-medium">
          <span className={cn("grid size-5 place-items-center rounded-full", done ? "bg-ok text-white" : "border-2 border-line-strong")}>
            {done && <Check className="size-3" strokeWidth={3} />}
          </span>
          <span className={done ? "" : "text-ink-3"}>{t}</span>
        </li>
      ))}
    </ul>
  );
}

function PetRows() {
  const rows = [
    { name: "Luna", species: "DOG", sub: "Golden Retriever · Carolina Díaz", tone: "ok" as const, status: "Al día" },
    { name: "Olivia", species: "CAT", sub: "Europeo común · Martín Sosa", tone: "warn" as const, status: "Vacuna en 4 días" },
  ];
  return (
    <ul className="w-full max-w-md space-y-2.5 text-ink" aria-hidden>
      {rows.map((r) => (
        <li key={r.name} className="flex items-center gap-3 rounded-card bg-surface p-3">
          <PetPhoto species={r.species} photoUrl={petPhotoPath(r.name)} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[20px] font-semibold leading-none tracking-[-0.03em]">{r.name}</p>
            <p className="mt-1 truncate text-[12.5px] text-ink-2">{r.sub}</p>
          </div>
          <span className="shrink-0"><Badge tone={r.tone}>{r.status}</Badge></span>
        </li>
      ))}
    </ul>
  );
}

function Messages() {
  return (
    <div className="w-full max-w-md space-y-2.5" aria-hidden>
      <WaBubble from="clinic">Hola Carolina A Luna le toca la antirrábica el 12/03. ¿Te reservamos turno?</WaBubble>
      <div className="flex justify-end"><WaBubble from="reply">¡Sí! El sábado a la mañana</WaBubble></div>
      <p className="flex items-center gap-1.5 pt-1 text-[12.5px] text-night-fg-2"><MessageCircle className="size-3.5" aria-hidden /> Enviado desde Huella con un toque</p>
    </div>
  );
}

const CARDS = [
  { n: "1", title: "Cargá tu clínica", text: "Nombre, logo, color y plan sanitario. Lo dejás a tu manera en unos minutos.", card: "border border-line bg-surface text-ink", sub: "text-ink-2", Mini: Checklist, mini: "bg-sunken !p-4 sm:!p-8" },
  { n: "2", title: "Sumá a tus pacientes", text: "Dueño, mascota y lo que ya tiene aplicado. Huella calcula las próximas fechas por vos.", card: "bg-brand text-brand-fg", sub: "text-brand-fg/80", Mini: PetRows, mini: "" },
  { n: "3", title: "Avisá con un toque", text: "Cuando se acerca una fecha, el mensaje sale escrito. Vos solo apretás enviar.", card: "night-scope bg-night text-night-fg", sub: "text-night-fg-2", Mini: Messages, mini: "" },
];

export function Steps() {
  return (
    <Sheet tone="paper" id="tres-pasos" labelledBy="pasos-titulo">
      <Container>
        <SheetHeader id="pasos-titulo" title="Tres pasos y listo.">
          No hay nada que instalar ni que migrar de golpe. Empezás con lo básico y la clínica se acomoda sola.
        </SheetHeader>
        <div className="mt-14 space-y-4 sm:mt-20 sm:space-y-5">
          {CARDS.map(({ n, title, text, card, sub, Mini, mini }, i) => (
            <article
              key={n}
              className={cn("grid grid-cols-1 items-center gap-8 rounded-[20px] p-6 sm:rounded-[24px] sm:p-12 lg:min-h-[380px] lg:grid-cols-2 lg:sticky lg:top-[calc(5.5rem+var(--i)*1.25rem)]", card)}
              style={{ "--i": i } as React.CSSProperties}
            >
              <div>
                <p className="display-num text-[88px] opacity-90 sm:text-[120px]" aria-hidden>{n}</p>
                <h3 className="mt-3 text-[32px] leading-none tracking-[-0.045em] sm:text-[44px]">
                  <span className="sr-only">Paso {n}: </span>{title}
                </h3>
                <p className={cn("mt-4 max-w-sm text-[15px] leading-relaxed sm:text-[16px]", sub)}>{text}</p>
              </div>
              <div className={cn("grid min-w-0 grid-cols-1 place-items-center overflow-hidden rounded-[22px] p-0 sm:p-8 lg:justify-self-end lg:w-full", mini)}>
                <Mini />
              </div>
            </article>
          ))}
        </div>
      </Container>
    </Sheet>
  );
}
