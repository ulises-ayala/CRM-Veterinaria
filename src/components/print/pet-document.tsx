import type { Clinic, PetDocument, PetDocumentItem } from "@prisma/client";
import { PatientBlock, type PetWithOwners } from "./certificate";
import { Letterhead, SignatureBlock } from "./letterhead";
import { PrintHeading } from "./print-sheet";
import { formatDate } from "@/lib/dates";
import { formatWeight } from "@/lib/format";

type Props = { clinic: Clinic; pet: PetWithOwners; doc: PetDocument & { items: PetDocumentItem[] } };

export function PrescriptionSheet({ clinic, pet, doc }: Props) {
  return (
    <>
      <Letterhead clinic={clinic} title="Receta" issued={formatDate(doc.date)} />
      <PatientBlock pet={pet} today={doc.date} weight={doc.weightKg != null ? formatWeight(doc.weightKg) : null} />
      {doc.diagnosis && (
        <>
          <PrintHeading>Diagnóstico</PrintHeading>
          <p>{doc.diagnosis}</p>
        </>
      )}
      <PrintHeading>Indicaciones</PrintHeading>
      <ol className="divide-y divide-line">
        {doc.items.map((it, i) => (
          <li key={it.id} className="print-avoid flex gap-3 py-3 first:pt-1">
            <span className="tnum w-5 shrink-0 text-ink-3">{i + 1}.</span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-baseline justify-between gap-x-6">
                <span className="text-[15.5px] font-semibold">{it.drug}</span>
                {it.quantity && <span className="font-medium">Cantidad: {it.quantity}</span>}
              </p>
              <p className="mt-0.5 whitespace-pre-line">{it.directions}</p>
            </div>
          </li>
        ))}
      </ol>
      {doc.body && (
        <>
          <PrintHeading>Observaciones</PrintHeading>
          <p className="whitespace-pre-line">{doc.body}</p>
        </>
      )}
      <SignatureBlock name={doc.staffName} role={doc.staffLicense ? `Matrícula ${doc.staffLicense}` : "Firma y matrícula"} />
    </>
  );
}

export function ConsentSheet({ clinic, pet, doc }: Props) {
  return (
    <>
      <Letterhead clinic={clinic} title="Consentimiento informado" issued={formatDate(doc.date)} />
      <PatientBlock pet={pet} today={doc.date} />
      <PrintHeading>Procedimiento</PrintHeading>
      <p className="text-[15.5px] font-semibold">{doc.title}</p>
      <PrintHeading>Declaración</PrintHeading>
      <p className="whitespace-pre-line leading-relaxed">{doc.body}</p>
      <div className="print-avoid mt-16 grid grid-cols-2 gap-10 text-center text-[12px]">
        <div>
          <div className="h-px bg-ink" />
          <p className="mt-1.5 font-medium">{doc.ownerName ?? "Firma y aclaración de la persona responsable"}</p>
          <p className="text-ink-3">{doc.ownerDni ? `DNI ${doc.ownerDni}` : "DNI ____________________"}</p>
        </div>
        <div>
          <div className="h-px bg-ink" />
          <p className="mt-1.5 font-medium">{doc.staffName}</p>
          <p className="text-ink-3">{doc.staffLicense ? `Matrícula ${doc.staffLicense}` : "Firma y matrícula"}</p>
        </div>
      </div>
    </>
  );
}
