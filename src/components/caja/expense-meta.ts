import { Building2, Briefcase, CircleDollarSign, Lightbulb, Megaphone, Package, Receipt, Truck, Wrench, type LucideIcon } from "lucide-react";
import type { ExpenseCategory } from "@/lib/constants";

export const EXPENSE_ICON: Record<ExpenseCategory, LucideIcon> = {
  SUPPLIER: Truck,
  RENT: Building2,
  SALARIES: Briefcase,
  UTILITIES: Lightbulb,
  TAXES: Receipt,
  SUPPLIES: Package,
  MAINTENANCE: Wrench,
  MARKETING: Megaphone,
  OTHER: CircleDollarSign,
};

/** Un egreso tal como lo necesita la lista (todo serializable). */
export interface ExpenseRowData {
  id: string;
  amountLabel: string;
  amountInput: string;
  category: string;
  method: string;
  description: string | null;
  timeLabel: string;
  dateInput: string;
  supplierId: string | null;
  supplierName: string | null;
  purchaseNumber: number | null;
  /** Pago a un proveedor: no se edita desde acá. */
  locked: boolean;
}

export interface ExpenseDayGroup {
  key: string;
  label: string;
  totalLabel: string;
  count: number;
  rows: ExpenseRowData[];
}
