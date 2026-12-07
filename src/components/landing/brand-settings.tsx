"use client";

import { useState } from "react";
import { Bell, Heart, MessageCircle, Minus, PawPrint, Plus, Stethoscope, Syringe } from "lucide-react";
import { PetPhoto } from "@/components/ui/pet-photo";
import { petPhotoPath } from "@/lib/assets";
import { cn, readableOn } from "@/lib/format";
import { FadeIn } from "./bits/fade-in";
import { Container, Sheet, SheetHeader } from "./sheet";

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
        checked ? "bg-brand" : "bg-ink/20",
      )}
    >
      <span className={cn("absolute left-0.5 top-0.5 size-6 rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.25)] transition-transform duration-200 ease-[var(--ease-out)]", checked && "translate-x-5")} />
    </button>
  );
}

function Row({ label, hint, id, stack, children }: { label: string; hint: string; id: string; stack?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("flex justify-between gap-x-4 gap-y-3 border-t border-line px-5 py-4 first:border-t-0 sm:px-6", stack ? "flex-col sm:flex-row sm:items-center" : "items-center")}>
      <div className="min-w-0">
        <p id={id} className="text-[15px] font-semibold">{label}</p>
        <p className="mt-0.5 text-[13.5px] leading-snug text-ink-2">{hint}</p>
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
    <Sheet id="tu-marca" labelledBy="marca-titulo">
      <Container>
        <SheetHeader id="marca-titulo" eyebrow="Tu marca" title="Tu clínica," muted="con tu marca.">
          Cada veterinaria pone su nombre, su logo y su color. Tus clientes ven tu clínica, no la nuestra. Probá los ajustes acá abajo.
        </SheetHeader>

        <div className="mt-12 grid grid-cols-1 gap-3 sm:mt-16 lg:grid-cols-[1.25fr_1fr]">
          {/* Vista previa en vivo del portal */}
          <FadeIn>
            <div className="glass brand-scope h-full overflow-hidden rounded-[28px] p-2 text-ink sm:rounded-[32px]" style={vars}>
              <div className="flex items-center justify-between px-4 pb-3 pt-2.5 text-[12.5px] text-ink-2">
                <span className="flex items-center gap-2 font-medium"><span className="size-1.5 rounded-full bg-brand" /> Vista previa del portal</span>
                <span className="tnum hidden sm:inline">{colorName} · Aviso {DAYS[days]} días antes</span>
              </div>
              <div className="grid grid-cols-1 gap-6 rounded-[22px] bg-[linear-gradient(180deg,var(--bg-top)_0%,var(--bg-mid)_45%,var(--bg)_100%)] p-5 sm:rounded-[26px] sm:p-7 md:grid-cols-[1fr_1fr] md:items-end">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="grid size-11 place-items-center rounded-full bg-brand text-brand-fg transition-colors"><Logo className="size-5" strokeWidth={1.75} aria-hidden /></span>
                    <div>
                      <p className="text-[16px] font-semibold leading-tight">Veterinaria San Roque</p>
                      <p className="text-[12.5px] text-ink-2">Portal de mascotas</p>
                    </div>
                  </div>
                  <p className="mt-8 font-display text-[44px] font-medium leading-[0.95] tracking-[-0.045em] sm:text-[60px]">
                    Buen día,<br /><span className="text-ink-2">Carolina.</span>
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-2">
                    {portal ? (
                      <span className="inline-flex h-11 items-center gap-2 rounded-full bg-night px-5 text-[14px] font-medium text-night-fg"><MessageCircle className="size-4" strokeWidth={1.75} aria-hidden /> Escribinos</span>
                    ) : (
                      <span className="inline-flex h-11 items-center rounded-full bg-white/60 px-5 text-[14px] font-medium text-ink-2">Portal para dueños desactivado</span>
                    )}
                    <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand-100 px-3 text-[13px] font-medium text-brand-800 transition-colors"><Bell className="size-3.5" strokeWidth={1.75} aria-hidden /> Te avisamos {DAYS[days]} días antes</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="glass flex items-center gap-3 rounded-[22px] p-2.5">
                    <PetPhoto species="DOG" photoUrl={petPhotoPath("Luna")} size="lg" className="!size-16 !rounded-[16px]" />
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-[22px] font-medium leading-none tracking-[-0.03em]">Luna</p>
                      <p className="mt-1 text-[13px] text-ink-2">Golden Retriever</p>
                    </div>
                    <span className="mr-1 rounded-full bg-ok-soft px-2.5 py-1 text-[12px] font-medium text-ok-ink">Al día</span>
                  </div>
                  {plan && (
                    <div className="glass-accent flex items-center gap-3 rounded-[22px] p-3 transition-colors">
                      <span className="grid size-11 place-items-center rounded-full bg-white/80 text-ink"><Syringe className="size-[18px]" strokeWidth={1.75} aria-hidden /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[14.5px] font-semibold">Antirrábica</p>
                        <p className="text-[13px] text-ink-2">Próxima: <span className="tnum">12/03/2027</span></p>
                      </div>
                      <span className="mr-1 rounded-full bg-white/80 px-2.5 py-1 text-[12px] font-medium text-ink">Plan de la clínica</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </FadeIn>

          {/* Ajustes */}
          <FadeIn delay={0.1} className="glass rounded-[28px] py-2 sm:rounded-[32px]">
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
                      "size-8 rounded-full border-2 border-white outline-offset-2 transition-transform duration-150 active:scale-[0.92]",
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
                className="pill-white flex h-10 items-center gap-2 rounded-full pl-1 pr-4 text-[13.5px] font-medium transition-[background-color,transform] hover:bg-white active:scale-[0.97]"
              >
                <span className="grid size-8 place-items-center rounded-full bg-brand text-brand-fg"><Logo className="size-4" strokeWidth={1.75} aria-hidden /></span> Cambiar
              </button>
            </Row>
            <Row id="set-days" label="Días de aviso" hint="Cuántos días antes del vencimiento se avisa al dueño.">
              <div role="group" aria-labelledby="set-days" className="flex items-center gap-1 rounded-full bg-sunken p-1">
                <button type="button" aria-label="Menos días" disabled={days === 0} onClick={() => setDays(days - 1)} className="pill-white grid size-8 place-items-center rounded-full transition-[background-color,transform] hover:bg-white disabled:opacity-40 active:scale-[0.95]"><Minus className="size-4" strokeWidth={1.75} aria-hidden /></button>
                <span className="tnum w-9 text-center text-[15px] font-semibold" aria-live="polite">{DAYS[days]}</span>
                <button type="button" aria-label="Más días" disabled={days === DAYS.length - 1} onClick={() => setDays(days + 1)} className="pill-white grid size-8 place-items-center rounded-full transition-[background-color,transform] hover:bg-white disabled:opacity-40 active:scale-[0.95]"><Plus className="size-4" strokeWidth={1.75} aria-hidden /></button>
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

