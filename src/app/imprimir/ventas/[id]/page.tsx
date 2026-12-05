import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { getSale } from "@/server/services/sales";
import { PrintPage } from "@/components/print/print-sheet";
import { PrintToolbar } from "@/components/print/print-toolbar";
import { SaleReceipt } from "@/components/print/sale-receipt";
import { formatSaleNumber } from "@/lib/sales-math";

export const metadata: Metadata = { title: "Comprobante de venta" };

export default async function PrintSalePage({ params }: { params: Promise<{ id: string }> }) {
  const { clinicId, clinic } = await requireStaff();
  const { id } = await params;
  const sale = await getSale(db, clinicId, id);
  if (!sale || sale.status === "OPEN" || sale.status === "CANCELLED") notFound();
  return (
    <PrintPage color={clinic.primaryColor} toolbar={<PrintToolbar backHref={`/panel/ventas/${id}`} backLabel="Venta" title={`Comprobante ${formatSaleNumber(sale.number)}`} />}>
      <SaleReceipt clinic={clinic} sale={sale} />
    </PrintPage>
  );
}
