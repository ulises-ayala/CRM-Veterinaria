"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight, Lock } from "lucide-react";
import { EXPENSE_CATEGORY_LABEL, PAYMENT_METHOD_LABEL, type ExpenseCategory, type PaymentMethod } from "@/lib/constants";
import { Figure } from "@/components/charts/panel-kit";
import { ExpenseDialog } from "./expense-dialog";
import { EXPENSE_ICON, type ExpenseDayGroup, type ExpenseRowData } from "./expense-meta";

function RowBody({ e }: { e: ExpenseRowData }) {
  const cat = e.category as ExpenseCategory;
  const Icon = EXPENSE_ICON[cat] ?? EXPENSE_ICON.OTHER;
  const sub = [EXPENSE_CATEGORY_LABEL[cat] ?? "Otros", e.supplierName, e.purchaseNumber ? `Compra N° ${e.purchaseNumber}` : null].filter(Boolean).join(" · ");
  return (
    <>
      <span className="pill-white grid size-10 shrink-0 place-items-center rounded-full text-ink-2 transition-colors group-hover:text-ink" aria-hidden><Icon className="size-[18px]" strokeWidth={1.75} /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold leading-snug">{e.description || EXPENSE_CATEGORY_LABEL[cat] || "Egreso"}</span>
        <span className="block truncate text-[13px] text-ink-3"><span className="tnum">{e.timeLabel}</span> · {sub}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="tnum block text-[16px] font-semibold leading-snug">−{e.amountLabel}</span>
        <span className="block text-[12.5px] text-ink-3">{PAYMENT_METHOD_LABEL[e.method as PaymentMethod] ?? e.method}</span>
      </span>
    </>
  );
}

const rowCls = "group flex w-full items-center gap-3.5 rounded-control px-3 py-3 text-left transition-[background-color,transform] duration-150 hover:bg-sunken active:scale-[0.995]";

/** Egresos agrupados por día con subtotal. Tocar uno lo abre para editar (solo administración); los pagos a proveedores llevan a su cuenta. */
export function ExpensesList({ groups, categories, suppliers, today, canEdit }: { groups: ExpenseDayGroup[]; categories: ExpenseCategory[]; suppliers: { id: string; name: string }[]; today: string; canEdit: boolean }) {
  const [editing, setEditing] = React.useState<ExpenseRowData | null>(null);
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <div className="space-y-3">
        {groups.map((g) => (
          <section key={g.key} aria-labelledby={`eday-${g.key}`} className="glass rounded-card">
            <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <h2 id={`eday-${g.key}`} className="truncate text-[18px] font-medium leading-tight tracking-[-0.02em] first-letter:uppercase">{g.label}</h2>
                <p className="mt-0.5 text-[13px] text-ink-3">{g.count === 1 ? "1 egreso" : `${g.count} egresos`}</p>
              </div>
              <p className="display-num shrink-0 text-[26px]" aria-label={`Subtotal del día ${g.totalLabel}`}><Figure value={g.totalLabel} /></p>
            </header>
            <ul className="divide-y divide-line px-2 py-1.5 sm:px-3">
              {g.rows.map((e) => (
                <li key={e.id}>
                  {e.locked && e.supplierId ? (
                    <Link href={`/panel/caja/cuentas/proveedores/${e.supplierId}`} className={rowCls} aria-label={`Pago a proveedor de ${e.amountLabel}: ver cuenta de ${e.supplierName ?? "proveedor"}`}>
                      <RowBody e={e} />
                      <Lock className="size-3.5 shrink-0 text-ink-3" aria-hidden strokeWidth={1.75} />
                    </Link>
                  ) : canEdit && !e.locked ? (
                    <button type="button" className={rowCls} aria-label={`Editar egreso de ${e.amountLabel}, ${e.description || EXPENSE_CATEGORY_LABEL[e.category as ExpenseCategory]}`} onClick={() => { setEditing(e); setOpen(true); }}>
                      <RowBody e={e} />
                      <ChevronRight className="hidden size-4 shrink-0 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100 sm:block" aria-hidden strokeWidth={1.75} />
                    </button>
                  ) : (
                    <div className={rowCls.replace("hover:bg-sunken active:scale-[0.995]", "")}><RowBody e={e} /></div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <ExpenseDialog open={open} onOpenChange={setOpen} expense={editing} categories={categories} suppliers={suppliers} today={today} canDelete={canEdit} />
    </>
  );
}
