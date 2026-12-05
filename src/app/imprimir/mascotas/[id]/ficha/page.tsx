import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { getClinicalSheet } from "@/server/services/documents";
import { DomainError } from "@/server/services/events";
import { PrintPage } from "@/components/print/print-sheet";
import { PrintToolbar } from "@/components/print/print-toolbar";
import { ClinicalSheet } from "@/components/print/clinical-sheet";
import { todayDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Ficha clínica" };

export default async function ClinicalSheetPage({ params }: { params: Promise<{ id: string }> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const { id } = await params;
  const sheet = await getClinicalSheet(db, clinicId, id).catch((e) => {
    if (e instanceof DomainError) notFound();
    throw e;
  });
  return (
    <PrintPage color={clinic.primaryColor} toolbar={<PrintToolbar backHref={`/panel/mascotas/${id}`} backLabel={sheet.pet.name} title={`Ficha clínica de ${sheet.pet.name}`} />}>
      <ClinicalSheet clinic={clinic} sheet={sheet} today={todayDate(clinic.timezone)} signerName={user.name} />
    </PrintPage>
  );
}
