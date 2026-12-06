import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { requireOwner } from "@/server/auth/owner-session";
import { DomainError } from "@/server/services/events";
import { getStayReport } from "@/server/services/stay-report";
import { PrintPage } from "@/components/print/print-sheet";
import { PrintToolbar } from "@/components/print/print-toolbar";
import { StayReportDoc } from "@/components/print/stay-report";

export const metadata: Metadata = { title: "Informe de alta" };

/** Informe para el dueño: exige sesión de dueño y el vínculo con la mascota (el servicio lo verifica en la misma consulta). */
export default async function PortalStayPrintPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const { owner, clinic } = await requireOwner(slug);
  const stay = await getStayReport(db, { clinicId: clinic.id, ownerId: owner.id }, id).catch((e) => {
    if (e instanceof DomainError) notFound();
    throw e;
  });
  return (
    <PrintPage color={clinic.primaryColor} toolbar={<PrintToolbar backHref={`/c/${slug}/portal/estadias/${id}`} backLabel={stay.pet.name} title={`Informe de ${stay.pet.name}`} />}>
      <StayReportDoc stay={stay} />
    </PrintPage>
  );
}
