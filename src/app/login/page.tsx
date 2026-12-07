import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Image from "next/image";
import { ArrowLeft, Syringe } from "lucide-react";
import { STAFF_COOKIE, readSession } from "@/server/auth/session";
import { db } from "@/server/db";
import { LoginForm } from "./login-form";
import { HuellaWordmark } from "@/components/ui/logo";
import { PetPhoto } from "@/components/ui/pet-photo";
import { SCENES, petPhotoPath } from "@/lib/assets";

export const metadata: Metadata = { title: "Ingresar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const session = await readSession(STAFF_COOKIE);
  // Solo saltea el login si el usuario de la sesión sigue existiendo (p. ej. tras regenerar la base
  // queda una cookie válida de un usuario borrado y el panel la rechaza: sin esto, entra en un bucle).
  if (session?.typ === "staff") {
    const user = await db.staffUser.findFirst({ where: { id: session.sub, clinicId: session.clinicId }, select: { id: true } });
    if (user) redirect("/panel");
  }
  const { next } = await searchParams;
  const demo = process.env.DEMO_MODE === "true";

  return (
    <div className="grid min-h-dvh gap-3 p-2 sm:p-3 lg:grid-cols-[1.05fr_1fr]">
      {/* Foto del consultorio en un panel, con la marca y una novedad de vidrio encima */}
      <aside className="night-scope relative isolate hidden overflow-hidden rounded-[32px] bg-night p-4 text-night-fg lg:flex lg:flex-col lg:justify-between">
        <Image src={SCENES.consultorio} alt="" fill priority sizes="55vw" className="-z-20 object-cover" style={{ objectPosition: "50% 30%" }} />
        <span aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-[72%] bg-gradient-to-t from-night/90 via-night/55 to-transparent" />
        <Link href="/" aria-label="Huella, inicio" className="glass-strong flex h-12 w-fit items-center rounded-full pl-1.5 pr-4 text-ink">
          <HuellaWordmark className="gap-2 [&>span:last-child]:text-[19px]" />
        </Link>
        <div className="p-6 pb-4">
          <h2 className="max-w-[34rem] text-[52px] leading-[0.98] tracking-[-0.045em] text-night-fg">
            Cada mascota tiene su historia. <span className="text-night-fg-2">Que no se te pase ninguna vacuna.</span>
          </h2>
          <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-night-fg/85">
            Fichas, recordatorios automáticos y avisos por WhatsApp, en un panel pensado para el mostrador de una veterinaria.
          </p>
          <div className="glass-pop mt-8 flex w-fit items-center gap-3 rounded-full p-1.5 pr-5 text-ink">
            <span className="relative">
              <PetPhoto species="DOG" photoUrl={petPhotoPath("Luna")} size="md" />
              <span className="absolute -bottom-0.5 -right-1 grid size-5 place-items-center rounded-full bg-night text-night-fg ring-2 ring-white" aria-hidden>
                <Syringe className="size-[11px]" strokeWidth={2} />
              </span>
            </span>
            <div className="text-sm">
              <p className="font-semibold">Luna recibió su Antirrábica</p>
              <p className="text-ink-2">Próxima dosis agendada para el 12/03/2027</p>
            </div>
          </div>
        </div>
      </aside>

      <main className="glass flex flex-col rounded-[28px] px-5 py-5 sm:rounded-[32px] sm:px-10 sm:py-8">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="pill-white inline-flex h-10 items-center gap-1.5 rounded-full pl-3 pr-4 text-sm font-medium text-ink-2 transition-colors hover:bg-white hover:text-ink">
            <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden /> Volver
          </Link>
          <div className="lg:hidden"><HuellaWordmark className="[&>span:last-child]:text-[20px]" /></div>
        </div>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
          <h1 className="text-[40px] leading-[1.02] tracking-[-0.04em] sm:text-[44px]">Ingresá al panel</h1>
          <p className="mt-3 text-[15px] text-ink-2">Con tu email y contraseña del equipo de la veterinaria.</p>
          <LoginForm next={next} demo={demo} />
          {demo && (
            <p className="mt-8 text-sm text-ink-2">
              ¿Sos dueño de una mascota? <Link href="/c/san-roque/portal" className="font-medium text-ink underline decoration-ink/30 underline-offset-4 transition-colors hover:decoration-ink">Entrá al portal (demo)</Link>.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
