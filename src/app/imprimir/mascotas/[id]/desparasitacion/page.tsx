import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { getCertificateRows, getPetDocumentBase } from "@/server/services/documents";
import { DomainError } from "@/server/services/events";
import { PrintPage } from "@/components/print/print-sheet";
import { PrintToolbar } from "@/components/print/print-toolbar";
import { Certificate } from "@/components/print/certificate";
import { todayDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Certificado de desparasitación" };

export default async function CertificatePage({ params }: { params: Promise<{ id: string }> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const { id } = await params;
  const scope = { clinicId };
  const [pet, rows] = await Promise.all([getPetDocumentBase(db, scope, id), getCertificateRows(db, scope, id, "DEWORMING")]).catch((e) => {
    if (e instanceof DomainError) notFound();
    throw e;
  });
  return (
    <PrintPage color={clinic.primaryColor} toolbar={<PrintToolbar backHref={`/panel/mascotas/${id}`} backLabel={pet.name} title={`Certificado de desparasitación de ${pet.name}`} />}>
      <Certificate kind="DEWORMING" clinic={clinic} pet={pet} rows={rows} today={todayDate(clinic.timezone)} signerName={user.name} />
    </PrintPage>
  );
}
