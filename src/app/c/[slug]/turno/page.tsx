import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { db } from "@/server/db";
import { getClinicBySlug } from "@/server/auth/owner-session";
import { peekAppointmentToken } from "@/server/services/appointment-tokens";
import { AppointmentResponse } from "@/components/portal/appointment-response";
import { formatDayName, formatTime, toDateOnly } from "@/lib/dates";

// Página pública y neutra: el link del email trae un token; no se indexa ni se manda el link como referrer.
export const metadata: Metadata = { title: "Tu turno", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function AppointmentLinkPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ t?: string }> }) {
  const { slug } = await params;
  const { t } = await searchParams;
  const clinic = await getClinicBySlug(slug);
  if (!clinic) notFound();
  const token = typeof t === "string" ? t : "";
  const info = await peekAppointmentToken(db, clinic.id, token);

  const when = info.startsAt ? `${formatDayName(toDateOnly(info.startsAt, clinic.timezone))} a las ${formatTime(info.startsAt, clinic.timezone)} hs` : "";
  const closed = info.state === "ok" && info.appointmentStatus !== "SCHEDULED" && info.appointmentStatus !== "CONFIRMED";

  return (
    <main className="rise mx-auto max-w-md py-12 sm:py-16">
      <div className="rounded-card border border-line bg-surface p-6 sm:p-8">
        {info.state === "ok" && !closed ? (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">{clinic.name}</p>
            <h1 className="mt-2 text-[30px] leading-[1.05]">
              {info.purpose === "CONFIRM" ? `¿Confirmás el turno de ${info.petName}?` : `¿Cancelás el turno de ${info.petName}?`}
            </h1>
            <p className="mt-3 text-[17px] text-ink-2 first-letter:uppercase">{when}</p>
            <div className="mt-7">
              <AppointmentResponse slug={slug} token={token} purpose={info.purpose!} petName={info.petName!} whenLabel={when} />
            </div>
          </>
        ) : (
          <div className="text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-sunken text-ink-2"><CircleAlert className="size-7" aria-hidden /></span>
            <h1 className="mt-4 text-[26px] leading-tight">
              {closed ? "Este turno ya no admite cambios" : info.state === "used" ? "Este enlace ya se usó" : info.state === "expired" ? "Este enlace venció" : "No encontramos este enlace"}
            </h1>
            <p className="mt-2 text-[15px] text-ink-2">
              {closed
                ? "Ya fue atendido o cancelado."
                : info.state === "used"
                  ? "Si ya confirmaste o cancelaste, no hace falta hacer nada más."
                  : "Puede que esté incompleto o que el turno ya haya pasado."}{" "}
              Si necesitás ayuda, escribinos por WhatsApp.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
