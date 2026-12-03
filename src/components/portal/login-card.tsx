"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowRight, CheckCircle2, Mail, Sparkles } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { requestMagicLinkAction, type MagicLinkState } from "@/server/actions/portal";

const DEMO_EMAIL = "dueno@demo.vet";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" loading={pending}>
      {pending ? "Enviando…" : <>Enviarme el enlace <ArrowRight className="size-4" aria-hidden /></>}
    </Button>
  );
}

export function LoginCard({ slug, clinicName, demo }: { slug: string; clinicName: string; demo: boolean }) {
  const [state, action] = useActionState(requestMagicLinkAction.bind(null, slug), {} as MagicLinkState);
  const inputRef = React.useRef<HTMLInputElement>(null);

  if (state.status === "sent") {
    return (
      <div className="rise" role="status">
        <span className="grid size-12 place-items-center rounded-2xl bg-ok-soft text-ok-ink"><CheckCircle2 className="size-6" aria-hidden /></span>
        <h1 className="mt-5 text-[30px] leading-tight sm:text-[36px]">Revisá tu correo</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{state.message}</p>
        {state.demoLink && (
          <div className="mt-6 rounded-card border border-dashed border-brand/40 bg-brand-50 p-4">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-brand-800">
              <Sparkles className="size-4" aria-hidden /> Modo demo: acá está tu enlace
            </p>
            <p className="mt-1 text-[13px] text-ink-2">En producción llega por email. Sirve una sola vez.</p>
            <a href={state.demoLink} className={buttonClass("primary", "md", "mt-3.5 w-full")}>
              Entrar a mis mascotas <ArrowRight className="size-4" aria-hidden />
            </a>
          </div>
        )}
        <form action={action} className="mt-6">
          <input type="hidden" name="email" value={state.email ?? ""} />
          <p className="text-[13px] text-ink-3">¿No te llegó? Mirá en spam o <button type="submit" className="font-medium text-brand-700 underline underline-offset-4">pedí otro enlace</button>.</p>
        </form>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-[34px] leading-[1.08] sm:text-[42px]">Las mascotas de tu familia, en tu celular</h1>
      <p className="mt-4 text-[16px] leading-relaxed text-ink-2">
        Mirá las vacunas, los turnos y el historial de tus mascotas en {clinicName}. Entrás sin contraseña: te mandamos un enlace a tu email.
      </p>
      <form action={action} className="mt-7 space-y-4">
        {state.status === "error" && (
          <div role="alert" className="rounded-control border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{state.message}</div>
        )}
        <Field label="Tu email" htmlFor="owner-email" hint="El mismo que le diste a la veterinaria.">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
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
              className="h-12 pl-10 text-base"
            />
          </div>
        </Field>
        <Submit />
      </form>
      {demo && (
        <div className="mt-8 rounded-card border border-dashed border-line-strong bg-surface/70 p-4">
          <p className="text-[13px] font-semibold text-ink-2">Modo demo</p>
          <p className="mt-1 text-[13px] text-ink-3">Probá con el dueño de ejemplo. El enlace aparece acá mismo, sin correo.</p>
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
  );
}
