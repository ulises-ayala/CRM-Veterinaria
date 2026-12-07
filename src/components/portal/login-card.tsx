"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowRight, Mail, MailCheck, Sparkles } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { SceneBanner } from "@/components/portal/scene-banner";
import { SCENES } from "@/lib/assets";
import { requestMagicLinkAction, type MagicLinkState } from "@/server/actions/portal";

const DEMO_EMAIL = "dueno@demo.vet";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="h-14 w-full text-[16px]" loading={pending}>
      {pending ? "Enviando…" : <>Enviarme el enlace <ArrowRight className="size-4" aria-hidden /></>}
    </Button>
  );
}

export function LoginCard({ slug, clinicName, demo }: { slug: string; clinicName: string; demo: boolean }) {
  const [state, action] = useActionState(requestMagicLinkAction.bind(null, slug), {} as MagicLinkState);
  const inputRef = React.useRef<HTMLInputElement>(null);

  if (state.status === "sent") {
    return (
      <div className="rise space-y-3" role="status">
        <div className="glass rounded-[30px] p-2">
          <SceneBanner src={SCENES.gatoCalido} position="50% 30%" className="aspect-[16/10]">
            <span className="grid size-12 place-items-center rounded-full bg-white/90 text-ink"><MailCheck className="size-6" strokeWidth={1.75} aria-hidden /></span>
          </SceneBanner>
        </div>
        <div className="glass rounded-[30px] p-5 sm:p-7">
          <h1 className="text-[44px] leading-[0.98] tracking-[-0.045em] sm:text-[52px]">Revisá tu correo</h1>
          <p className="mt-3 text-[16px] leading-relaxed text-ink-2">{state.message}</p>
          {state.demoLink && (
            <div className="glass-accent mt-6 rounded-[24px] p-4 sm:p-5">
              <p className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                <Sparkles className="size-4" strokeWidth={1.75} aria-hidden /> Modo demo: acá está tu enlace
              </p>
              <p className="mt-1 text-[13.5px] text-ink-2">En producción llega por email. Sirve una sola vez.</p>
              <a href={state.demoLink} className={buttonClass("primary", "lg", "mt-4 h-14 w-full text-[16px]")}>
                Entrar a mis mascotas <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
              </a>
            </div>
          )}
          <form action={action} className="mt-6">
            <input type="hidden" name="email" value={state.email ?? ""} />
            <p className="text-[13.5px] text-ink-2">¿No te llegó? Mirá en spam o <button type="submit" className="font-medium text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink">pedí otro enlace</button>.</p>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rise glass rounded-[30px] p-2">
        <SceneBanner src={SCENES.hogarAbrazo} alt="Una chica abraza a su perro golden en el sillón" priority position="60% 40%" className="aspect-[6/5] sm:aspect-[16/11]">
          <p className="inline-flex h-8 items-center rounded-full bg-white/90 px-3.5 text-[13px] font-medium text-ink">{clinicName}</p>
          <h1 className="mt-3 text-[34px] leading-[0.98] tracking-[-0.045em] text-white sm:text-[52px]">Las mascotas de tu familia, en tu celular</h1>
        </SceneBanner>
      </div>
      <div className="rise glass rounded-[30px] p-5 sm:p-7" style={{ ["--i" as string]: 1 }}>
        <p className="text-[16px] leading-relaxed text-ink-2">
          Mirá las vacunas, los turnos y el historial de tus mascotas. Entrás sin contraseña: te mandamos un enlace a tu email.
        </p>
        <form action={action} className="mt-6 space-y-4">
          {state.status === "error" && (
            <div role="alert" className="rounded-control border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{state.message}</div>
          )}
          <Field label="Tu email" htmlFor="owner-email" hint="El mismo que le diste a la veterinaria.">
            <div className="relative">
              <Mail className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-2" strokeWidth={1.75} aria-hidden />
              <Input
                id="owner-email"
                ref={inputRef}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                spellCheck={false}
                required
                defaultValue={state.email}
                placeholder="nombre@correo.com"
                className="h-14 pl-11 text-base"
              />
            </div>
          </Field>
          <Submit />
        </form>
        {demo && (
          <div className="mt-6 rounded-[22px] border border-edge bg-apricot-soft p-4 text-apricot-ink">
            <p className="text-[13px] font-semibold">Modo demo</p>
            <p className="mt-1 text-[13px]">Probá con el dueño de ejemplo. El enlace aparece acá mismo, sin correo.</p>
            <Button
              size="sm"
              variant="secondary"
              className="mt-3"
              onClick={() => {
                if (inputRef.current) {
                  inputRef.current.value = DEMO_EMAIL;
                  inputRef.current.focus();
                }
              }}
            >
              Usar {DEMO_EMAIL}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
