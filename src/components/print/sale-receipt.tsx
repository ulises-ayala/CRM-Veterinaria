import type { Clinic } from "@prisma/client";
import { Letterhead } from "./letterhead";
import { Facts, PrintHeading } from "./print-sheet";
import type { getSale } from "@/server/services/sales";
import { PAYMENT_METHOD_LABEL, SALE_SOURCE_LABEL, type PaymentMethod, type SaleSource } from "@/lib/constants";
import { formatDateTime } from "@/lib/dates";
import { fullName } from "@/lib/format";
import { formatARS } from "@/lib/money";
import { formatQty, formatSaleNumber } from "@/lib/sales-math";

type SaleDetail = NonNullable<Awaited<ReturnType<typeof getSale>>>;

/** Comprobante de venta imprimible. Aclara que no es un comprobante fiscal. */
export function SaleReceipt({ clinic, sale }: { clinic: Clinic; sale: SaleDetail }) {
  const tz = clinic.timezone;
  const voided = sale.status === "VOIDED";
  const when = formatDateTime(sale.completedAt ?? sale.createdAt, tz);
  const byMethod = new Map<string, number>();
  for (const p of sale.payments) byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + p.amountCents);
  return (
    <>
      <Letterhead clinic={clinic} title={`${SALE_SOURCE_LABEL[sale.source as SaleSource] === "Mostrador" ? "Comprobante de venta" : SALE_SOURCE_LABEL[sale.source as SaleSource]} ${formatSaleNumber(sale.number)}`} issued={when} />
      <p className="mt-3 inline-block rounded border border-ink/40 px-2 py-0.5 text-[11.5px] font-semibold uppercase tracking-[0.1em]">Comprobante no fiscal</p>
      {voided && <p className="mt-3 text-[15px] font-semibold uppercase tracking-[0.1em] text-danger-ink">Anulado{sale.voidedAt ? ` el ${formatDateTime(sale.voidedAt, tz)}` : ""}</p>}

      <PrintHeading>Datos</PrintHeading>
      <Facts
        items={[
          ["Cliente", sale.owner ? fullName(sale.owner) : "Consumidor final"],
          ["Paciente", sale.pet?.name],
          ["Atendió", (sale.seller ?? sale.createdBy)?.name],
        ]}
      />

      <PrintHeading>Detalle</PrintHeading>
      <table className="w-full text-left text-[12.5px]">
        <thead>
          <tr className="border-b border-ink/40 text-[11.5px] uppercase tracking-[0.08em] text-ink-3">
            <th className="py-1.5 pr-2 font-semibold">Descripción</th>
            <th className="px-2 py-1.5 text-right font-semibold">Cant.</th>
            <th className="px-2 py-1.5 text-right font-semibold">Precio</th>
            <th className="py-1.5 pl-2 text-right font-semibold">Importe</th>
          </tr>
        </thead>
        <tbody>
          {sale.items.map((i) => (
            <tr key={i.id} className="border-b border-line align-top">
              <td className="py-1.5 pr-2">{i.description}{i.discountPct > 0 && <span className="text-ink-3"> (-{i.discountPct}%)</span>}</td>
              <td className="tnum px-2 py-1.5 text-right">{formatQty(i.qtyMilli, i.unitLabel)}</td>
              <td className="tnum px-2 py-1.5 text-right">{formatARS(i.unitPriceCents)}</td>
              <td className="tnum py-1.5 pl-2 text-right font-medium">{formatARS(i.lineTotalCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="print-avoid ml-auto mt-4 w-64 space-y-1 text-[12.5px]">
        {sale.discountCents > 0 && (
          <>
            <div className="flex justify-between"><dt className="text-ink-3">Subtotal</dt><dd className="tnum">{formatARS(sale.subtotalCents)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-3">Descuento{sale.discountPct ? ` ${sale.discountPct}%` : ""}</dt><dd className="tnum">-{formatARS(sale.discountCents)}</dd></div>
          </>
        )}
        <div className="flex justify-between border-t border-ink/70 pt-1.5 text-[15px] font-semibold"><dt>Total</dt><dd className="tnum">{formatARS(sale.totalCents)}</dd></div>
        {!voided && [...byMethod.entries()].map(([m, c]) => (
          <div key={m} className="flex justify-between"><dt className="text-ink-3">Pagó con {(PAYMENT_METHOD_LABEL[m as PaymentMethod] ?? m).toLowerCase()}</dt><dd className="tnum">{formatARS(c)}</dd></div>
        ))}
        {!voided && sale.balanceCents > 0 && <div className="flex justify-between font-semibold"><dt>Saldo a cuenta</dt><dd className="tnum">{formatARS(sale.balanceCents)}</dd></div>}
      </dl>

      {sale.note && <p className="mt-6 text-[12px] text-ink-2"><span className="font-semibold">Nota:</span> {sale.note}</p>}
      <p className="mt-10 border-t border-line pt-3 text-center text-[12px] text-ink-3">Documento no válido como factura. Gracias por elegir {clinic.name}.</p>
    </>
  );
}
