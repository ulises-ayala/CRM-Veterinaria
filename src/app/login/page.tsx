import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Bell, Syringe } from "lucide-react";
import { STAFF_COOKIE, readSession } from "@/server/auth/session";
import { LoginForm } from "./login-form";
import { HuellaWordmark } from "@/components/ui/logo";

export const metadata: Metadata = { title: "Ingresar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const session = await readSession(STAFF_COOKIE);
  if (session?.typ === "staff") redirect("/panel");
  const { next } = await searchParams;
  const demo = process.env.DEMO_MODE === "true";

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-brand-800 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <svg aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-[520px] text-white/[0.05]" viewBox="0 0 100 100" fill="currentColor">
          <ellipse cx="50" cy="66" rx="24" ry="20" />
          <ellipse cx="22" cy="42" rx="9" ry="12" />
          <ellipse cx="42" cy="26" rx="9" ry="13" />
          <ellipse cx="62" cy="26" rx="9" ry="13" />
          <ellipse cx="80" cy="42" rx="9" ry="12" />
        </svg>
        <div className="relative font-display text-[22px] font-semibold tracking-tight">Huella</div>
        <div className="relative max-w-md">
          <h2 className="text-[44px] leading-[1.08] text-white">Cada mascota tiene su historia. Que no se te pase ninguna vacuna.</h2>
          <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-white/75">
            Fichas, recordatorios automáticos y avisos por WhatsApp, en un panel pensado para el mostrador de una veterinaria.
          </p>
        </div>
        <div className="relative space-y-3">
          <div className="flex items-center gap-3 rounded-2xl bg-white/10 p-4 backdrop-blur-sm ring-1 ring-white/15">
            <span className="grid size-10 place-items-center rounded-xl bg-white/15"><Syringe className="size-5" /></span>
            <div className="text-sm">
              <p className="font-semibold">Luna recibió su Antirrábica</p>
              <p className="text-white/70">Próxima dosis agendada para el 12/03/2027</p>
            </div>
          </div>
          <div className="ml-8 flex items-center gap-3 rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/10">
            <span className="grid size-10 place-items-center rounded-xl bg-white/10"><Bell className="size-5" /></span>
            <div className="text-sm">
              <p className="font-semibold">3 vacunas vencen esta semana</p>
              <p className="text-white/70">Avisales por WhatsApp con un toque</p>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-ink-3 transition-colors hover:text-ink">
            <ArrowLeft className="size-4" aria-hidden /> Volver
          </Link>
          <div className="lg:hidden"><HuellaWordmark /></div>
        </div>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
          <h1 className="text-[34px] leading-tight">Ingresá al panel</h1>
          <p className="mt-2 text-[15px] text-ink-2">Con tu email y contraseña del equipo de la veterinaria.</p>
          <LoginForm next={next} demo={demo} />
          {demo && (
            <p className="mt-8 text-sm text-ink-2">
              ¿Sos dueño de una mascota? <Link href="/c/san-roque/portal" className="font-medium text-brand-700 underline underline-offset-4">Entrá al portal (demo)</Link>.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
