import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";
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
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <aside className="night-scope relative isolate hidden overflow-hidden bg-night p-12 text-night-fg lg:flex lg:flex-col lg:justify-between">
        <Image src={SCENES.consultorio} alt="" fill priority sizes="55vw" className="-z-20 object-cover opacity-60" style={{ objectPosition: "50% 30%" }} />
        <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-night via-night/55 to-night/70" />
        <HuellaWordmark className="text-night-fg" />
        <div className="max-w-md">
          <h2 className="text-[52px] leading-[0.98] tracking-[-0.04em] text-night-fg">Cada mascota tiene su historia. Que no se te pase ninguna vacuna.</h2>
          <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-night-fg-2">
            Fichas, recordatorios automáticos y avisos por WhatsApp, en un panel pensado para el mostrador de una veterinaria.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-card bg-night/80 p-3.5 pr-5 ring-1 ring-white/15 backdrop-blur-sm">
          <PetPhoto species="DOG" photoUrl={petPhotoPath("Luna")} size="md" />
          <div className="text-sm">
            <p className="font-semibold">Luna recibió su Antirrábica</p>
            <p className="text-night-fg-2">Próxima dosis agendada para el 12/03/2027</p>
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
