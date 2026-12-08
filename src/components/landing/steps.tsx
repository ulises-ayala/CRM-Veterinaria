import { Check, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PetPhoto } from "@/components/ui/pet-photo";
import { petPhotoPath } from "@/lib/assets";
import { cn } from "@/lib/format";
import { WaBubble } from "./mocks";
import { Container, Sheet, SheetHeader } from "./sheet";

function Checklist() {
  const items = [
    ["Datos y horarios de la clínica", true],
    ["Plan sanitario con 6 vacunas", true],
    ["Servicios y precios", true],
    ["Invitar al equipo", false],
  ] as const;
  return (
    <ul className="w-full max-w-md space-y-2 text-ink" aria-hidden>
      {items.map(([t, done]) => (
        <li key={t} className="flex items-center gap-3 rounded-full border border-edge bg-field py-2.5 pl-2.5 pr-4 text-[14px] font-medium">
          <span className={cn("grid size-6 place-items-center rounded-full", done ? "bg-night text-night-fg" : "border-[1.5px] border-dashed border-ink/30")}>
            {done && <Check className="size-3" strokeWidth={3} />}
          </span>
          <span className={done ? "" : "text-ink-2"}>{t}</span>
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
        <li key={r.name} className="flex items-center gap-3 rounded-[22px] border border-edge bg-white/80 p-2.5 pr-3">
          <PetPhoto species={r.species} photoUrl={petPhotoPath(r.name)} size="lg" className="!rounded-[16px]" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[20px] font-medium leading-none tracking-[-0.03em]">{r.name}</p>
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
      <WaBubble from="clinic">Hola Carolina, a Luna le toca la antirrábica el 12/03. ¿Te reservamos turno?</WaBubble>
      <div className="flex justify-end"><WaBubble from="reply">¡Sí! El sábado a la mañana</WaBubble></div>
      <p className="flex items-center gap-1.5 pt-1 text-[12.5px] text-night-fg-2"><MessageCircle className="size-3.5" aria-hidden /> Enviado desde Huella con un toque</p>
    </div>
  );
}

const CARDS = [
  { n: "1", title: "Cargá tu clínica", text: "Datos, horarios, plan sanitario y precios. Queda lista en unos minutos.", card: "glass bg-white/70 text-ink", sub: "text-ink-2", num: "text-ink-3", Mini: Checklist, mini: "bg-sunken" },
  { n: "2", title: "Sumá a tus pacientes", text: "Dueño, mascota y lo que ya tiene aplicado. Huella calcula las próximas fechas por vos.", card: "glass-accent", sub: "text-ink-2", num: "text-ink-2", Mini: PetRows, mini: "bg-white/35" },
  { n: "3", title: "Avisá con un toque", text: "Cuando se acerca una fecha, el mensaje sale escrito. Vos solo apretás enviar.", card: "night-scope bg-night text-night-fg", sub: "text-night-fg-2", num: "text-night-fg-2", Mini: Messages, mini: "bg-night-2" },
];

export function Steps() {
  return (
    <Sheet id="tres-pasos" labelledBy="pasos-titulo">
      <Container>
        <SheetHeader id="pasos-titulo" eyebrow="Para empezar" title="Tres pasos" muted="y listo.">
          No hay nada que instalar ni que migrar de golpe. Empezás con lo básico y la clínica se acomoda sola.
        </SheetHeader>
        <div className="mt-12 space-y-3 sm:mt-16">
          {CARDS.map(({ n, title, text, card, sub, num, Mini, mini }, i) => (
            <article
              key={n}
              className={cn(
                "grid grid-cols-1 items-center gap-6 rounded-[28px] p-2 sm:rounded-[36px] lg:sticky lg:top-[calc(5.5rem+var(--i)*1.25rem)] lg:min-h-[380px] lg:grid-cols-2",
                card,
              )}
              style={{ "--i": i } as React.CSSProperties}
            >
              <div className="px-5 pb-2 pt-6 sm:px-10 sm:pt-10 lg:py-10">
                <p className={cn("display-num text-[88px] font-light sm:text-[120px]", num)} aria-hidden>{n}</p>
                <h3 className="mt-3 text-[32px] font-medium leading-none tracking-[-0.045em] sm:text-[44px]">
                  <span className="sr-only">Paso {n}: </span>{title}
                </h3>
                <p className={cn("mt-4 max-w-sm text-[15px] leading-relaxed sm:text-[16px]", sub)}>{text}</p>
              </div>
              <div className={cn("grid min-w-0 grid-cols-1 place-items-center self-stretch overflow-hidden rounded-[22px] p-4 sm:rounded-[30px] sm:p-8", mini)}>
                <Mini />
              </div>
            </article>
          ))}
        </div>
      </Container>
    </Sheet>
  );
}
