import Link from "next/link";
import { formatDate } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { PAYMENT_METHOD_LABEL, type PaymentMethod } from "@/lib/constants";
import { cn } from "@/lib/format";
import { thClass } from "@/components/charts/panel-kit";

const cell = "px-3 first:pl-5 last:pr-5 sm:first:pl-6 sm:last:pr-6";

export interface LedgerView {
  id: string;
  date: Date;
  kind: "DEBIT" | "CREDIT";
  amountCents: number;
  balanceCents: number;
  label: string;
  method: string | null;
  href?: string | null;
}

/**
 * Cuenta corriente: fecha, concepto, debe (aumenta la deuda), haber (la baja) y saldo corrido.
 * En pantallas chicas cada movimiento es una fila de dos renglones (sin scroll horizontal).
 * Va a sangre dentro de un panel: las celdas de los extremos traen su propio margen.
 */
export function LedgerTable({ rows, debitLabel, creditLabel }: { rows: LedgerView[]; debitLabel: string; creditLabel: string }) {
  return (
    <>
      <ul className="divide-y divide-line px-5 sm:hidden">
        {rows.map((r) => (
          <li key={r.id} className="py-3">
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 truncate text-[14.5px] font-medium">{r.href ? <Link href={r.href} className="underline decoration-line-strong underline-offset-4">{r.label}</Link> : r.label}</p>
              <p className={cn("tnum shrink-0 text-[15px] font-medium", r.kind === "CREDIT" && "text-ok-ink")}>{r.kind === "DEBIT" ? "+" : "−"}{formatARS(r.amountCents)}</p>
            </div>
            <p className="tnum mt-0.5 flex justify-between text-[12.5px] text-ink-3">
              <span>{formatDate(r.date)}{r.method ? ` · ${PAYMENT_METHOD_LABEL[r.method as PaymentMethod] ?? r.method}` : ""}</span>
              <span>Saldo {formatARS(r.balanceCents)}</span>
            </p>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-left text-[14px] sm:table">
        <thead>
          <tr className={cn("border-b border-line", thClass)}>
            <th scope="col" className={cn("w-32 py-3 font-semibold", cell)}>Fecha</th>
            <th scope="col" className={cn("py-3 font-semibold", cell)}>Movimiento</th>
            <th scope="col" className={cn("w-32 py-3 text-right font-semibold", cell)}>{debitLabel}</th>
            <th scope="col" className={cn("w-32 py-3 text-right font-semibold", cell)}>{creditLabel}</th>
            <th scope="col" className={cn("w-36 py-3 text-right font-semibold", cell)}>Saldo</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.id} className="transition-colors hover:bg-sunken">
              <td className={cn("tnum py-3 text-ink-2", cell)}>{formatDate(r.date)}</td>
              <td className={cn("py-3", cell)}>
                {r.href ? <Link href={r.href} className="font-medium underline decoration-line-strong underline-offset-4">{r.label}</Link> : <span className="font-medium">{r.label}</span>}
                {r.method && <span className="text-ink-3"> · {PAYMENT_METHOD_LABEL[r.method as PaymentMethod] ?? r.method}</span>}
              </td>
              <td className={cn("tnum py-3 text-right", cell)}>{r.kind === "DEBIT" ? formatARS(r.amountCents) : ""}</td>
              <td className={cn("tnum py-3 text-right text-ok-ink", cell)}>{r.kind === "CREDIT" ? formatARS(r.amountCents) : ""}</td>
              <td className={cn("tnum py-3 text-right font-medium", cell)}>{formatARS(r.balanceCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
