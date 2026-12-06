"use client";

import * as React from "react";
import { CalendarCheck, CalendarX2, CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { respondToAppointmentAction } from "@/server/actions/appointment-response";
import type { RespondResult } from "@/server/services/appointment-tokens";

/** Botón único de la página pública: confirmar o cancelar. Muestra el resultado en el mismo lugar. */
export function AppointmentResponse({ slug, token, purpose, petName, whenLabel }: { slug: string; token: string; purpose: "CONFIRM" | "CANCEL"; petName: string; whenLabel: string }) {
  const [state, action, pending] = React.useActionState(respondToAppointmentAction.bind(null, slug), null as RespondResult | null);

  if (state?.ok) {
    const confirmed = state.outcome === "CONFIRMED";
    return (
      <div role="status" className="text-center">
        <span className={`mx-auto grid size-14 place-items-center rounded-full ${confirmed ? "bg-ok-soft text-ok-ink" : "bg-sunken text-ink-2"}`}>
          {confirmed ? <CalendarCheck className="size-7" aria-hidden /> : <CalendarX2 className="size-7" aria-hidden />}
        </span>
        <h2 className="mt-4 text-[26px] leading-tight">{confirmed ? "¡Turno confirmado!" : "Turno cancelado"}</h2>
        <p className="mt-2 text-[15px] text-ink-2">
          {confirmed ? `Te esperamos con ${petName} el ${whenLabel}.` : `Cancelamos el turno de ${petName}. Si querés reprogramarlo, escribinos por WhatsApp.`}
        </p>
      </div>
    );
  }
  if (state && !state.ok) {
    const msg =
      state.reason === "closed"
        ? "Ese turno ya no admite cambios porque fue atendido o ya estaba cancelado."
        : state.reason === "expired"
          ? "Este enlace venció."
          : state.reason === "used"
            ? "Este enlace ya se usó."
            : "Este enlace no es válido.";
    return (
      <div role="alert" className="text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-warn-soft text-warn-ink"><CircleAlert className="size-7" aria-hidden /></span>
        <p className="mt-4 text-[15px] text-ink-2">{msg} Si necesitás ayuda, escribinos por WhatsApp.</p>
      </div>
    );
  }

  const confirm = purpose === "CONFIRM";
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="token" value={token} />
      <Button type="submit" size="lg" variant={confirm ? "primary" : "danger"} loading={pending} className="w-full">
        {confirm ? "Sí, confirmar el turno" : "Sí, cancelar el turno"}
      </Button>
      <p className="text-center text-[13px] text-ink-3">{confirm ? "Con un toque queda confirmado." : "Liberamos el horario para otra mascota."}</p>
    </form>
  );
}
