import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { DomainError } from "@/server/services/events";
import { getStayReport } from "@/server/services/stay-report";
import { PrintPage } from "@/components/print/print-sheet";
import { PrintToolbar } from "@/components/print/print-toolbar";
import { StayReportDoc } from "@/components/print/stay-report";

export const metadata: Metadata = { title: "Informe de alta" };

export default async function StayPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const { id } = await params;
  const stay = await getStayReport(db, { clinicId }, id).catch((e) => {
    if (e instanceof DomainError) notFound();
    throw e;
  });
  const title = stay.kind === "HOSPITALIZATION" ? `Informe de alta de ${stay.pet.name}` : `Comprobante de estadía de ${stay.pet.name}`;
  return (
    <PrintPage color={clinic.primaryColor} toolbar={<PrintToolbar backHref={`/panel/internacion/${id}`} backLabel={stay.pet.name} title={title} />}>
      <StayReportDoc stay={stay} signerName={stay.dischargedBy?.name ?? user.name} />
    </PrintPage>
  );
}
