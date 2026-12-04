"use client";

import { useState } from "react";
import { Bell, Heart, MessageCircle, Minus, PawPrint, Plus, Stethoscope, Syringe } from "lucide-react";
import { PetPhoto } from "@/components/ui/pet-photo";
import { petPhotoPath } from "@/lib/assets";
import { cn, readableOn } from "@/lib/format";
import { FadeIn } from "./bits/fade-in";
import { Container, Sheet } from "./sheet";

const SWATCHES = [
  { name: "Celeste", hex: "#4aa8e8" },
  { name: "Verde", hex: "#3d9a5f" },
  { name: "Violeta", hex: "#7c5cc4" },
  { name: "Coral", hex: "#e8705a" },
  { name: "Mostaza", hex: "#d99a2b" },
];
const LOGOS = [
  { name: "Huella", Icon: PawPrint },
  { name: "Corazón", Icon: Heart },
  { name: "Estetoscopio", Icon: Stethoscope },
];
const DAYS = [3, 7, 15];

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 active:scale-[0.97]",
        checked ? "bg-brand" : "bg-line-strong",
      )}
    >
      <span className={cn("absolute left-0.5 top-0.5 size-6 rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.25)] transition-transform duration-200 ease-[var(--ease-out)]", checked && "translate-x-5")} />
    </button>
  );
}

function Row({ label, hint, id, stack, children }: { label: string; hint: string; id: string; stack?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("flex justify-between gap-x-4 gap-y-3 border-t border-line-strong/60 py-4 last:border-b", stack ? "flex-col sm:flex-row sm:items-center" : "items-center")}>
      <div className="min-w-0">
        <p id={id} className="text-[15px] font-semibold">{label}</p>
        <p className="mt-0.5 text-[13px] leading-snug text-ink-2">{hint}</p>
      </div>
      {children}
    </div>
  );
}

export function BrandSettings() {
  const [color, setColor] = useState(SWATCHES[0].hex);
  const [logo, setLogo] = useState(0);
  const [days, setDays] = useState(1);
  const [plan, setPlan] = useState(true);
  const [portal, setPortal] = useState(true);
  const Logo = LOGOS[logo].Icon;
  const colorName = SWATCHES.find((s) => s.hex === color)?.name ?? "";

  const vars = { "--brand": color, "--brand-fg": readableOn(color) } as React.CSSProperties;

  return (
    <Sheet tone="paper" id="tu-marca" labelledBy="marca-titulo">
      <Container>
        {/* Vista previa en vivo */}
        <FadeIn>
          <div className="brand-scope overflow-hidden rounded-card border border-line bg-surface text-ink" style={vars}>
            <div className="flex items-center justify-between px-5 pt-5 text-[12px] text-ink-3 sm:px-8 sm:pt-6">
              <span className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-brand" /> Vista previa</span>
              <span className="tnum">{colorName} · Aviso {DAYS[days]} días antes</span>
            </div>
            <div className="grid grid-cols-1 gap-8 p-5 pb-6 sm:p-8 sm:pb-8 lg:grid-cols-[1.1fr_1fr] lg:items-end lg:gap-12">
              <div>
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-night text-brand"><Logo className="size-5" strokeWidth={2.1} aria-hidden /></span>
                  <div>
                    <p className="font-display text-[17px] font-semibold leading-tight">Veterinaria San Roque</p>
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-ink-3">Portal de mascotas</p>
                  </div>
                </div>
                <p className="mt-8 font-display text-[44px] font-semibold leading-[0.92] tracking-[-0.05em] sm:text-[72px] lg:text-[84px]">
                  Buen día,<br />Carolina.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  {portal ? (
                    <span className="inline-flex h-12 items-center gap-2 rounded-full bg-brand px-6 text-[15px] font-semibold text-brand-fg transition-colors"><MessageCircle className="size-4" aria-hidden /> Escribinos</span>
                  ) : (
                    <span className="inline-flex h-12 items-center rounded-full bg-sunken px-6 text-[14px] font-medium text-ink-3">Portal para dueños desactivado</span>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1.5 text-[13px] font-medium text-brand-800"><Bell className="size-3.5" aria-hidden /> Te avisamos {DAYS[days]} días antes</span>
                </div>
              </div>
              <div className="space-y-3">
                <div className="flex items-center gap-3 rounded-card border border-line bg-paper p-3">
                  <PetPhoto species="DOG" photoUrl={petPhotoPath("Luna")} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[22px] font-semibold leading-none tracking-[-0.03em]">Luna</p>
                    <p className="mt-1 text-[12.5px] text-ink-2">Golden Retriever</p>
                  </div>
                  <span className="rounded-full bg-ok-soft px-2.5 py-1 text-[12px] font-medium text-ok-ink">Al día</span>
                </div>
                {plan && (
                  <div className="flex items-center gap-3 rounded-card border border-line bg-paper p-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-brand-100 text-brand-800"><Syringe className="size-[18px]" aria-hidden /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold">Antirrábica</p>
                      <p className="text-[12.5px] text-ink-2">Próxima: <span className="tnum">12/03/2027</span></p>
                    </div>
                    <span className="rounded-full bg-brand px-2.5 py-1 text-[12px] font-semibold text-brand-fg">Plan de la clínica</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </FadeIn>

        {/* Texto + ajustes */}
        <div className="mt-14 grid grid-cols-1 gap-10 sm:mt-20 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
          <FadeIn>
            <h2 id="marca-titulo" className="text-[40px] leading-[0.98] tracking-[-0.045em] sm:text-[64px]">Tu clínica, con tu marca.</h2>
            <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-ink-2 sm:text-[17px]">
              Cada veterinaria pone su nombre, su logo y su color. Tus clientes ven tu clínica, no la nuestra. Probá los ajustes acá.
            </p>
          </FadeIn>

          <FadeIn delay={0.1}>
            <Row stack id="set-color" label="Color de la clínica" hint="Botones, avisos y acentos del portal y del panel.">
              <div role="group" aria-labelledby="set-color" className="flex gap-2">
                {SWATCHES.map((s) => (
                  <button
                    key={s.hex}
                    type="button"
                    aria-pressed={color === s.hex}
                    aria-label={s.name}
                    onClick={() => setColor(s.hex)}
                    className={cn(
                      "size-8 rounded-full border-2 border-surface outline-offset-2 transition-transform duration-150 active:scale-[0.92]",
                      color === s.hex ? "ring-2 ring-ink" : "ring-1 ring-line-strong",
                    )}
                    style={{ background: s.hex }}
                  />
                ))}
              </div>
            </Row>
            <Row id="set-logo" label="Logo" hint="Subís el tuyo; acá probás tres de ejemplo.">
              <button
                type="button"
                aria-labelledby="set-logo"
                aria-label={`Logo: ${LOGOS[logo].name}. Tocá para cambiar`}
                onClick={() => setLogo((logo + 1) % LOGOS.length)}
                className="flex h-10 items-center gap-2 rounded-control border border-line-strong bg-surface pl-1.5 pr-3 text-[13px] font-medium transition-colors hover:bg-paper active:scale-[0.97]"
              >
                <span className="grid size-7 place-items-center rounded-lg bg-night text-brand"><Logo className="size-4" aria-hidden /></span> Cambiar
              </button>
            </Row>
            <Row id="set-days" label="Días de aviso" hint="Cuántos días antes del vencimiento se avisa al dueño.">
              <div role="group" aria-labelledby="set-days" className="flex items-center gap-1 rounded-control border border-line-strong bg-surface p-0.5">
                <button type="button" aria-label="Menos días" disabled={days === 0} onClick={() => setDays(days - 1)} className="grid size-9 place-items-center rounded-lg transition-colors hover:bg-sunken disabled:opacity-35 active:scale-[0.95]"><Minus className="size-4" aria-hidden /></button>
                <span className="tnum w-9 text-center text-[15px] font-semibold" aria-live="polite">{DAYS[days]}</span>
                <button type="button" aria-label="Más días" disabled={days === DAYS.length - 1} onClick={() => setDays(days + 1)} className="grid size-9 place-items-center rounded-lg transition-colors hover:bg-sunken disabled:opacity-35 active:scale-[0.95]"><Plus className="size-4" aria-hidden /></button>
              </div>
            </Row>
            <Row id="set-plan" label="Plan sanitario" hint="Las vacunas y controles de tu clínica, con su frecuencia.">
              <Switch checked={plan} onChange={setPlan} label="Plan sanitario" />
            </Row>
            <Row id="set-portal" label="Portal para dueños" hint="Cada dueño entra con un enlace al email, sin contraseña.">
              <Switch checked={portal} onChange={setPortal} label="Portal para dueños" />
            </Row>
          </FadeIn>
        </div>
      </Container>
    </Sheet>
  );
}

