import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { DomainError } from "@/server/services/events";
import { getPetDocument } from "@/server/services/pet-documents";
import { ConsentSheet, PrescriptionSheet } from "@/components/print/pet-document";
import { PrintPage } from "@/components/print/print-sheet";
import { PrintToolbar } from "@/components/print/print-toolbar";
import { PET_DOCUMENT_LABEL, type PetDocumentKind } from "@/lib/pet-documents";

type Props = { params: Promise<{ id: string }> };

const load = cache(async (id: string) => {
  const { clinicId, clinic } = await requireStaff();
  const { doc, pet } = await getPetDocument(db, clinicId, id).catch((e) => {
    if (e instanceof DomainError) notFound();
    throw e;
  });
  return { clinic, doc, pet, title: `${PET_DOCUMENT_LABEL[doc.kind as PetDocumentKind]} de ${pet.name}` };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await load((await params).id)).title };
}

export default async function PetDocumentPage({ params }: Props) {
  const { clinic, doc, pet, title } = await load((await params).id);
  const Sheet = doc.kind === "PRESCRIPTION" ? PrescriptionSheet : ConsentSheet;
  return (
    <PrintPage color={clinic.primaryColor} toolbar={<PrintToolbar backHref={`/panel/mascotas/${pet.id}`} backLabel={pet.name} title={title} />}>
      <Sheet clinic={clinic} pet={pet} doc={doc} />
    </PrintPage>
  );
}
