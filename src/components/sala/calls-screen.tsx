"use client";

import * as React from "react";
import Link from "next/link";
import { Megaphone, X } from "lucide-react";
import { PetPhoto } from "@/components/ui/pet-photo";
import { plural } from "@/lib/format";
import { useAutoRefresh } from "./use-auto-refresh";

export interface ScreenCall {
  id: string;
  petName: string;
  species: string;
  photoUrl: string | null;
  area: string;
  calledAt: string | null;
}

/**
 * Pantalla para la TV de la sala de espera: pantalla completa, letra enorme, solo nombre de la mascota y área.
 * Sin datos del dueño. Se actualiza cada 5 s.
 */
export function CallsScreen({ clinicName, logoUrl, calls, waiting }: { clinicName: string; logoUrl: string | null; calls: ScreenCall[]; waiting: number }) {
  useAutoRefresh(5_000);
  const [clock, setClock] = React.useState("");
  React.useEffect(() => {
    const f = () => setClock(new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()));
    f();
    const t = setInterval(f, 15_000);
    return () => clearInterval(t);
  }, []);

  // El último llamado va grande; los anteriores quedan abajo.
  const [first, ...rest] = calls;

  return (
    <div className="night-scope keep-night fixed inset-0 z-[80] flex flex-col overflow-hidden bg-night text-night-fg">
      <header className="flex items-center justify-between gap-6 px-8 py-6 sm:px-14">
        <div className="flex min-w-0 items-center gap-4">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="size-12 rounded-xl object-cover" />
          ) : null}
          <p className="truncate text-[22px] font-semibold tracking-[-0.015em] sm:text-[28px]">{clinicName}</p>
        </div>
        <div className="flex items-center gap-6">
          <p className="tnum text-[28px] font-semibold text-night-fg-2 sm:text-[40px]" suppressHydrationWarning>{clock}</p>
          <Link href="/panel/sala" aria-label="Salir de la pantalla de llamados" className="grid size-11 place-items-center rounded-full text-night-fg-2 transition-[background-color,color,transform] duration-150 hover:bg-night-2 hover:text-night-fg active:scale-95">
            <X className="size-6" />
          </Link>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col px-8 pb-6 sm:px-14" aria-live="polite">
        {!first ? (
          <div className="grid flex-1 place-items-center text-center">
            <div>
              <Megaphone className="mx-auto size-16 text-night-fg-2" aria-hidden />
              <p className="mt-6 font-display text-[44px] leading-tight sm:text-[72px]">Esperá tranquilo</p>
              <p className="mt-3 text-[22px] text-night-fg-2 sm:text-[30px]">Te vamos a llamar por tu nombre.</p>
            </div>
          </div>
        ) : (
          <>
            <section aria-label="Llamando ahora" className="flex flex-1 flex-wrap items-center justify-center gap-x-12 gap-y-8">
              <PetPhoto species={first.species} photoUrl={first.photoUrl} name={first.petName} size="hero" className="!size-44 sm:!size-72 !rounded-[40px]" />
              <div className="min-w-0 text-center sm:text-left">
                <p className="text-[18px] font-semibold uppercase tracking-[0.12em] text-apricot sm:text-[24px]">Llamando ahora</p>
                <p className="mt-2 break-words font-display text-[64px] leading-[0.95] sm:text-[140px]">{first.petName}</p>
                <p className="mt-4 text-[28px] text-night-fg-2 sm:text-[48px]">{first.area}</p>
              </div>
            </section>
            {rest.length > 0 && (
              <section aria-label="Llamados anteriores" className="border-t border-night-2 pt-6">
                <p className="mb-3 text-[14px] font-semibold uppercase tracking-[0.1em] text-night-fg-2">También llamamos a</p>
                <ul className="flex flex-wrap gap-x-10 gap-y-3">
                  {rest.map((c) => (
                    <li key={c.id} className="flex items-baseline gap-3">
                      <span className="font-display text-[30px] sm:text-[44px]">{c.petName}</span>
                      <span className="text-[18px] text-night-fg-2 sm:text-[24px]">{c.area}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>

      <footer className="flex items-center justify-between border-t border-night-2 px-8 py-4 text-[18px] text-night-fg-2 sm:px-14 sm:text-[22px]">
        <span>{waiting === 0 ? "No hay nadie esperando" : `${plural(waiting, "paciente espera", "pacientes esperan")}`}</span>
        <span>Gracias por esperar</span>
      </footer>
    </div>
  );
}
