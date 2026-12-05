import type { Clinic } from "@prisma/client";
import { Letterhead, SignatureBlock } from "./letterhead";
import { PatientBlock } from "./certificate";
import { PrintHeading } from "./print-sheet";
import { formatDate } from "@/lib/dates";
import { formatWeight } from "@/lib/format";
import { EVENT_CATEGORY_LABEL, type EventCategory } from "@/lib/constants";
import type { getClinicalSheet } from "@/server/services/documents";

type Sheet = Awaited<ReturnType<typeof getClinicalSheet>>;

export function ClinicalSheet({ clinic, sheet, today, signerName }: { clinic: Clinic; sheet: Sheet; today: Date; signerName?: string | null }) {
  const { pet, events, weights, reminders } = sheet;
  return (
    <>
      <Letterhead clinic={clinic} title="Ficha clínica" issued={formatDate(today)} />
      <PatientBlock pet={pet} today={today} />

      {(pet.notes || pet.adopted || pet.deceased) && (
        <>
          <PrintHeading>Observaciones</PrintHeading>
          <ul className="space-y-1">
            {pet.adopted && <li>Mascota adoptada{pet.adoptedAt ? ` el ${formatDate(pet.adoptedAt)}` : ""}.</li>}
            {pet.deceased && <li>Paciente fallecido/a.</li>}
            {pet.notes && <li className="whitespace-pre-line">{pet.notes}</li>}
          </ul>
        </>
      )}

      {reminders.length > 0 && (
        <>
          <PrintHeading>Próximos vencimientos</PrintHeading>
          <ul className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2 print:grid-cols-2">
            {reminders.map((r) => (
              <li key={r.id} className="flex justify-between gap-3">
                <span>{r.title}</span>
                <span className="tnum font-medium">{formatDate(r.dueDate)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {weights.length > 0 && (
        <>
          <PrintHeading>Peso</PrintHeading>
          <p className="tnum">
            {weights.slice(0, 6).map((w) => `${formatDate(w.date)}: ${formatWeight(w.weightKg)}`).join("   ·   ")}
          </p>
        </>
      )}

      <PrintHeading>Historia clínica ({events.length} {events.length === 1 ? "atención" : "atenciones"})</PrintHeading>
      {events.length === 0 ? (
        <p className="rounded border border-dashed border-ink/30 px-4 py-6 text-center text-ink-3">Sin atenciones registradas.</p>
      ) : (
        <ol className="divide-y divide-line">
          {events.map((e) => (
            <li key={e.id} className="print-avoid grid grid-cols-[22mm_1fr] gap-x-4 py-2.5">
              <p className="tnum font-semibold">{formatDate(e.date)}</p>
              <div className="min-w-0">
                <p>
                  <span className="font-semibold">{e.eventType.name}</span>
                  <span className="text-ink-3"> · {EVENT_CATEGORY_LABEL[e.eventType.category as EventCategory] ?? e.eventType.category}</span>
                  {e.weightKg != null && <span className="tnum"> · {formatWeight(e.weightKg)}</span>}
                  {e.batch && <span> · Lote <span className="tnum">{e.batch}</span></span>}
                </p>
                {e.notes && <p className="mt-0.5 whitespace-pre-line text-ink-2">{e.notes}</p>}
                {e.attachments.length > 0 && <p className="mt-0.5 text-[12px] text-ink-3">Adjuntos: {e.attachments.map((a) => a.fileName).join(", ")}</p>}
                <p className="mt-0.5 text-[12px] text-ink-3">{e.staffUser?.name ?? ""}</p>
              </div>
            </li>
          ))}
        </ol>
      )}

      <SignatureBlock name={signerName} role="Profesional responsable" />
    </>
  );
}
