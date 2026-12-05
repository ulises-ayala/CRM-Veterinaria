import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { ownerAccount } from "@/server/services/accounts";
import { PrintPage } from "@/components/print/print-sheet";
import { PrintToolbar } from "@/components/print/print-toolbar";
import { AccountStatement } from "@/components/print/account-statement";
import { fullName } from "@/lib/format";
import { formatDate, todayDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Resumen de cuenta" };

export default async function PrintStatementPage({ params }: { params: Promise<{ id: string }> }) {
  const { clinicId, clinic } = await requireStaff();
  const { id } = await params;
  const acc = await ownerAccount(db, clinicId, id, clinic.timezone);
  if (!acc) notFound();
  const name = fullName(acc.owner);
  return (
    <PrintPage color={clinic.primaryColor} toolbar={<PrintToolbar backHref={`/panel/caja/cuentas/clientes/${id}`} backLabel="Cuenta corriente" title={`Resumen de cuenta · ${name}`} />}>
      <AccountStatement
        clinic={clinic}
        owner={{ name, dni: acc.owner.dni, phone: acc.owner.phone, address: acc.owner.address }}
        rows={acc.ledger.map((l) => ({ id: l.id, date: l.date, label: l.label, method: l.method, debitCents: l.kind === "DEBIT" ? l.amountCents : 0, creditCents: l.kind === "CREDIT" ? l.amountCents : 0, balanceCents: l.balanceCents }))}
        balanceCents={acc.balanceCents}
        aging={acc.aging}
        issued={formatDate(todayDate(clinic.timezone))}
      />
    </PrintPage>
  );
}
