"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { loginAction, type LoginState } from "./actions";

const DEMO_USERS = [
  { label: "Admin", email: "admin@sanroque.vet" },
  { label: "Veterinario", email: "vet@sanroque.vet" },
  { label: "Recepción", email: "recepcion@sanroque.vet" },
];

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="h-12 w-full text-[15px]" loading={pending}>
      {pending ? "Ingresando…" : "Entrar al panel"}
    </Button>
  );
}

export function LoginForm({ next, demo }: { next?: string; demo: boolean }) {
  const [state, action] = useActionState<LoginState, FormData>(loginAction, {});
  const emailRef = React.useRef<HTMLInputElement>(null);
  const passRef = React.useRef<HTMLInputElement>(null);

  return (
    <>
      <form action={action} className="mt-8 space-y-4">
        {next && <input type="hidden" name="next" value={next} />}
        {state.error && (
          <div role="alert" className="rounded-control border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">
            {state.error}
          </div>
        )}
        <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
          <Input id="email" name="email" type="email" autoComplete="username" required defaultValue={state.email} ref={emailRef} aria-invalid={!!state.fieldErrors?.email} placeholder="vos@tuveterinaria.com" className="h-12" />
        </Field>
        <Field label="Contraseña" htmlFor="password" error={state.fieldErrors?.password}>
          <Input id="password" name="password" type="password" autoComplete="current-password" required ref={passRef} aria-invalid={!!state.fieldErrors?.password} className="h-12" />
        </Field>
        <Submit />
      </form>

      {demo && (
        <div className="mt-8 rounded-[22px] border border-edge bg-apricot-soft p-4 text-apricot-ink">
          <p className="text-[13px] font-semibold">Modo demo · contraseña <code className="rounded-full bg-white/70 px-2 py-0.5 font-mono text-[12px]">demo1234</code></p>
          <div className="mt-3 flex flex-wrap gap-2">
            {DEMO_USERS.map((u) => (
              <Button
                key={u.email}
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (emailRef.current) emailRef.current.value = u.email;
                  if (passRef.current) passRef.current.value = "demo1234";
                  passRef.current?.focus();
                }}
              >
                {u.label}
              </Button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
