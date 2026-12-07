import type { Clinic } from "@prisma/client";
import { Letterhead, SignatureBlock } from "./letterhead";
import { Facts, PrintHeading } from "./print-sheet";
import { formatDate } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { PAYMENT_METHOD_LABEL, type PaymentMethod } from "@/lib/constants";
import { AGING_BUCKETS, AGING_LABEL, type AgingTotals } from "@/lib/account-math";

export interface StatementRow {
  id: string;
  date: Date;
  label: string;
  method: string | null;
  debitCents: number;
  creditCents: number;
  balanceCents: number;
}

/** Resumen de cuenta corriente de un cliente: datos, saldo, antigüedad y movimientos. */
export function AccountStatement({
  clinic,
  owner,
  rows,
  balanceCents,
  aging,
  issued,
}: {
  clinic: Pick<Clinic, "name" | "logoUrl" | "address" | "phone" | "email">;
  owner: { name: string; dni: string | null; phone: string | null; address: string | null };
  rows: StatementRow[];
  balanceCents: number;
  aging: AgingTotals;
  issued: string;
}) {
  return (
    <>
      <Letterhead clinic={clinic} title="Resumen de cuenta" issued={issued} />
      <div className="mt-5 grid gap-6 sm:grid-cols-2 print:grid-cols-2">
        <div>
          <PrintHeading>Cliente</PrintHeading>
          <Facts items={[["Nombre", owner.name], ["DNI", owner.dni], ["Teléfono", owner.phone], ["Dirección", owner.address]]} />
        </div>
        <div>
          <PrintHeading>Saldo</PrintHeading>
          <p className="tnum font-display text-[32px] font-medium leading-none tracking-[-0.03em]">{formatARS(balanceCents)}</p>
          <p className="mt-1.5 text-[12px] text-ink-3">{balanceCents > 0 ? "Saldo pendiente de pago a la fecha." : "La cuenta está al día."}</p>
        </div>
      </div>
      {balanceCents > 0 && (
        <>
          <PrintHeading>Antigüedad de la deuda</PrintHeading>
          <dl className="print-avoid grid grid-cols-4 gap-3">
            {AGING_BUCKETS.map((b) => (
              <div key={b}>
                <dt className="text-[12px] text-ink-3">{AGING_LABEL[b]}</dt>
                <dd className="tnum text-[14px] font-semibold">{formatARS(aging[b])}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <PrintHeading>Movimientos</PrintHeading>
      {rows.length === 0 ? (
        <p className="text-ink-3">Esta cuenta no tiene movimientos.</p>
      ) : (
        <table className="w-full text-left text-[12.5px]">
          <thead>
            <tr className="border-b border-ink/40 text-[12px] text-ink-3">
              <th className="w-[22mm] py-1.5 font-medium">Fecha</th>
              <th className="py-1.5 font-medium">Detalle</th>
              <th className="w-[26mm] py-1.5 text-right font-medium">Debe</th>
              <th className="w-[26mm] py-1.5 text-right font-medium">Pagó</th>
              <th className="w-[28mm] py-1.5 text-right font-medium">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line">
                <td className="tnum py-1.5">{formatDate(r.date)}</td>
                <td className="py-1.5">{r.label}{r.method ? ` · ${PAYMENT_METHOD_LABEL[r.method as PaymentMethod] ?? r.method}` : ""}</td>
                <td className="tnum py-1.5 text-right">{r.debitCents ? formatARS(r.debitCents) : ""}</td>
                <td className="tnum py-1.5 text-right">{r.creditCents ? formatARS(r.creditCents) : ""}</td>
                <td className="tnum py-1.5 text-right font-semibold">{formatARS(r.balanceCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <SignatureBlock name="Firma del cliente" role="Aclaración" />
    </>
  );
}
