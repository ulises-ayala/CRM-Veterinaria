import type { Clinic, Owner, Pet } from "@prisma/client";
import { Letterhead, SignatureBlock } from "./letterhead";
import { Facts, PrintHeading } from "./print-sheet";
import { SEX_LABEL, SPECIES_LABEL, type Sex, type Species } from "@/lib/constants";
import { ageLabel } from "@/lib/age";
import { formatDate } from "@/lib/dates";
import { fullName } from "@/lib/format";
import type { CertificateRow } from "@/server/services/documents";

export type PetWithOwners = Pet & { owners: Array<{ owner: Owner; isPrimary: boolean }> };

export function PatientBlock({ pet, today, weight }: { pet: PetWithOwners; today: Date; weight?: string | null }) {
  const owner = pet.owners[0]?.owner;
  const age = ageLabel(pet.birthDate, today);
  return (
    <div className="print-avoid grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 print:grid-cols-2">
      <div>
        <PrintHeading>Paciente</PrintHeading>
        <Facts
          items={[
            ["Nombre", pet.name],
            ["Especie", SPECIES_LABEL[pet.species as Species]],
            ["Raza", pet.breed],
            ["Sexo", `${SEX_LABEL[pet.sex as Sex]}${pet.neutered ? (pet.sex === "FEMALE" ? " · castrada" : " · castrado") : ""}`],
            ["Nacimiento", pet.birthDate ? `${formatDate(pet.birthDate)}${age ? ` (${age})` : ""}` : null],
            ...(weight ? [["Peso", weight] as [string, string]] : []),
            ["Pelaje", pet.color],
            ["Microchip", pet.microchip],
          ]}
        />
      </div>
      <div>
        <PrintHeading>Responsable</PrintHeading>
        {owner ? (
          <Facts
            items={[
              ["Nombre", fullName(owner)],
              ["DNI", owner.dni],
              ["Teléfono", owner.phone],
              ["Email", owner.email],
              ["Dirección", owner.address],
            ]}
          />
        ) : (
          <p className="text-ink-3">Sin responsable registrado.</p>
        )}
      </div>
    </div>
  );
}

export function Certificate({
  kind,
  clinic,
  pet,
  rows,
  today,
  signerName,
}: {
  kind: "VACCINE" | "DEWORMING";
  clinic: Clinic;
  pet: PetWithOwners;
  rows: CertificateRow[];
  today: Date;
  signerName?: string | null;
}) {
  const vaccine = kind === "VACCINE";
  const title = vaccine ? "Certificado de vacunación" : "Certificado de desparasitación";
  return (
    <>
      <Letterhead clinic={clinic} title={title} issued={formatDate(today)} />
      <p className="mt-5 text-[13px] leading-relaxed">
        Se deja constancia de que <strong>{pet.name}</strong>
        {pet.owners[0] && <>, de <strong>{fullName(pet.owners[0].owner)}</strong>,</>} recibió en {clinic.name} las siguientes {vaccine ? "vacunas" : "desparasitaciones"}, según consta en su historia clínica.
      </p>
      <PatientBlock pet={pet} today={today} />

      <PrintHeading>{vaccine ? "Vacunas aplicadas" : "Desparasitaciones aplicadas"}</PrintHeading>
      {rows.length === 0 ? (
        <p className="rounded border border-dashed border-ink/30 px-4 py-6 text-center text-ink-3">
          Todavía no hay {vaccine ? "vacunas" : "desparasitaciones"} registradas para {pet.name}.
        </p>
      ) : (
        // En el celular la tabla se desplaza de costado; impresa ocupa el ancho de la hoja.
        <div className="-mx-1 overflow-x-auto px-1 print:mx-0 print:overflow-visible print:px-0">
        <table className="w-full min-w-[520px] border-collapse text-left print:min-w-0">
          <thead>
            <tr className="border-b border-ink/70 text-[11.5px] uppercase tracking-[0.06em] text-ink-3">
              <th className="py-1.5 pr-3 font-semibold">Fecha</th>
              <th className="py-1.5 pr-3 font-semibold">{vaccine ? "Vacuna" : "Producto"}</th>
              <th className="py-1.5 pr-3 font-semibold">Lote</th>
              <th className="py-1.5 pr-3 font-semibold">Profesional</th>
              <th className="py-1.5 font-semibold">Próxima dosis</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line align-top">
                <td className="tnum py-2 pr-3">{formatDate(r.date)}</td>
                <td className="py-2 pr-3 font-semibold">{r.name}</td>
                <td className="tnum py-2 pr-3">{r.batch || "—"}</td>
                <td className="py-2 pr-3">{r.staffName || "—"}</td>
                <td className="tnum py-2">{r.nextDue ? formatDate(r.nextDue) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}

      <SignatureBlock name={signerName} role={signerName ? "Profesional responsable" : "Firma y matrícula"} />
      <p className="mt-8 text-[12px] leading-relaxed text-ink-3">
        Documento emitido por {clinic.name} el {formatDate(today)}. La fecha de la próxima dosis es orientativa y surge del plan sanitario de la clínica.
      </p>
    </>
  );
}
