import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Printer } from "lucide-react";
import { db } from "@/server/db";
import { requireOwner } from "@/server/auth/owner-session";
import { getOwnerStay, getStayReport } from "@/server/services/stay-report";
import { PetPhoto } from "@/components/ui/pet-photo";
import { Section } from "@/components/ui/section";
import { buttonClass } from "@/components/ui/button";
import { STAY_KIND_LABEL, type StayKind } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/dates";

export const metadata: Metadata = { title: "Estadía" };

/** Estadía de una mascota vista por su dueño, solo lectura. El vínculo PetOwner se verifica dentro de la consulta. */
export default async function PortalStayPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const { owner, clinic } = await requireOwner(slug);
  const stay = await getOwnerStay(db, clinic.id, owner.id, id);
  if (!stay) notFound();
  const tz = clinic.timezone;
  const kind = stay.kind as StayKind;
  const live = stay.status === "ACTIVE";
  const report = stay.status === "DISCHARGED" ? await getStayReport(db, { clinicId: clinic.id, ownerId: owner.id }, id) : null;

  return (
    <main className="py-6 sm:py-8">
      <Link href={`/c/${slug}/portal/mascotas/${stay.pet.id}`} className="mb-5 inline-flex items-center gap-1.5 text-[15px] text-ink-3 hover:text-ink"><ArrowLeft className="size-4" aria-hidden /> {stay.pet.name}</Link>
      <div className="rise flex items-center gap-4">
        <PetPhoto species={stay.pet.species} photoUrl={stay.pet.photoUrl} name={stay.pet.name} size="lg" />
        <div className="min-w-0">
          <h1 className="text-[40px] leading-[0.95] tracking-[-0.04em] sm:text-[52px]">{STAY_KIND_LABEL[kind]}</h1>
          <p className="mt-2 text-[17px] text-ink-2">
            {live ? `${stay.pet.name} sigue con nosotros desde el ${formatDate(stay.admittedAt)}.` : stay.status === "RESERVED" ? `Reserva para el ${formatDateTime(stay.admittedAt, tz)}.` : `${formatDate(stay.admittedAt)}${stay.dischargedAt ? ` a ${formatDate(stay.dischargedAt)}` : ""}.`}
          </p>
        </div>
      </div>

      {live && (
        <p className="mt-6 rounded-card bg-brand-100 px-5 py-4 text-[16px] text-brand-800">
          Te vamos dejando acá las novedades que marca el equipo. Si necesitás algo, llamanos{clinic.phone ? ` al ${clinic.phone}` : ""}.
        </p>
      )}

      {live && stay.entries.length === 0 && (
        <p className="mt-8 text-[16px] text-ink-3">Todavía no hay novedades cargadas. Apenas el equipo anote algo para vos, lo vas a ver acá.</p>
      )}

      {stay.entries.length > 0 && (
        <Section className="mt-8" title="Novedades" description={<span className="text-[15px]">Lo que el equipo quiso contarte.</span>}>
          <ol className="space-y-4">
            {stay.entries.map((e) => (
              <li key={e.id} className="rounded-card bg-sunken px-4 py-3.5">
                <p className="tnum text-[13px] text-ink-3">{formatDateTime(e.at, tz)}</p>
                <p className="mt-1 whitespace-pre-line text-[16px]">{e.text}</p>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {report && (
        <Section className="mt-8" title={kind === "HOSPITALIZATION" ? "Informe de alta" : "Comprobante de estadía"} action={<Link href={`/imprimir/portal/${slug}/internacion/${id}`} target="_blank" className={buttonClass("secondary", "md")}><Printer className="size-4" aria-hidden /> Ver e imprimir</Link>}>
          <dl className="space-y-5">
            {[["Diagnóstico", report.dischargeDiagnosis], ["Tratamiento", report.dischargeTreatment], ["Cómo evolucionó", report.dischargeEvolution], [kind === "HOSPITALIZATION" ? "Indicaciones para la casa" : "Recomendaciones", report.homeInstructions]].filter(([, v]) => v).map(([k, v]) => (
              <div key={k as string}><dt className="text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-3">{k}</dt><dd className="mt-1 whitespace-pre-line text-[16px]">{v}</dd></div>
            ))}
          </dl>
          {report.followUpDate && <p className="mt-5 flex items-center gap-2 text-[16px]"><FileText className="size-4" aria-hidden /> Control: <span className="tnum font-semibold">{formatDate(report.followUpDate)}</span></p>}
        </Section>
      )}
    </main>
  );
}
