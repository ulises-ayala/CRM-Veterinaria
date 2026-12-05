import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { requireOwner } from "@/server/auth/owner-session";
import { getCertificateRows, getPetDocumentBase } from "@/server/services/documents";
import { DomainError } from "@/server/services/events";
import { PrintPage } from "@/components/print/print-sheet";
import { PrintToolbar } from "@/components/print/print-toolbar";
import { Certificate } from "@/components/print/certificate";
import { todayDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Certificado de vacunación" };

/** Certificado para el dueño: exige sesión de dueño y que la mascota esté vinculada a él (el servicio lo verifica). */
export default async function PortalCertificatePage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const { owner, clinic } = await requireOwner(slug);
  const scope = { clinicId: clinic.id, ownerId: owner.id };
  const [pet, rows] = await Promise.all([getPetDocumentBase(db, scope, id), getCertificateRows(db, scope, id, "VACCINE")]).catch((e) => {
    if (e instanceof DomainError) notFound();
    throw e;
  });
  return (
    <PrintPage color={clinic.primaryColor} toolbar={<PrintToolbar backHref={`/c/${slug}/portal/mascotas/${id}`} backLabel={pet.name} title={`Certificado de vacunación de ${pet.name}`} />}>
      <Certificate kind="VACCINE" clinic={clinic} pet={pet} rows={rows} today={todayDate(clinic.timezone)} />
    </PrintPage>
  );
}
