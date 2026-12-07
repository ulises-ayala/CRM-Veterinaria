"use client";

import * as React from "react";
import { ChevronRight } from "lucide-react";
import { Figure } from "@/components/charts/panel-kit";
import { PAYMENT_CATEGORY_LABEL, PAYMENT_METHOD_LABEL, type PaymentCategory, type PaymentMethod } from "@/lib/constants";
import { PaymentDialog } from "./payment-dialog";
import { CATEGORY_ICON, type ClientOption, type DayGroup, type PaymentRowData } from "./payment-meta";

function Row({ p, onOpen }: { p: PaymentRowData; onOpen: () => void }) {
  const cat = p.category as PaymentCategory;
  const Icon = CATEGORY_ICON[cat] ?? CATEGORY_ICON.OTHER;
  const who = [p.petName, p.ownerName].filter(Boolean).join(" · ");
  const sub = [PAYMENT_CATEGORY_LABEL[cat] ?? "Otro", who || "Mostrador"].join(" · ");
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Editar cobro de ${p.amountLabel}, ${p.description || PAYMENT_CATEGORY_LABEL[cat]}`}
        className="group flex w-full items-center gap-3.5 rounded-control px-3 py-3 text-left transition-[background-color,transform] duration-150 hover:bg-sunken active:scale-[0.995]"
      >
        <span className="pill-white grid size-10 shrink-0 place-items-center rounded-full text-ink-2 transition-colors group-hover:text-ink" aria-hidden>
          <Icon className="size-[18px]" strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold leading-snug">{p.description || PAYMENT_CATEGORY_LABEL[cat] || "Cobro"}</span>
          <span className="block truncate text-[13px] text-ink-3">
            <span className="tnum">{p.timeLabel}</span> · {sub}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="tnum block text-[16px] font-semibold leading-snug">{p.amountLabel}</span>
          <span className="block text-[12.5px] text-ink-3">{PAYMENT_METHOD_LABEL[p.method as PaymentMethod] ?? p.method}</span>
        </span>
        <ChevronRight className="hidden size-4 shrink-0 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100 sm:block" aria-hidden strokeWidth={1.75} />
      </button>
    </li>
  );
}

/** Movimientos agrupados por día con subtotal. Tocar un cobro lo abre para editar. */
export function PaymentsList({
  groups,
  options,
  today,
  canDelete,
}: {
  groups: DayGroup[];
  options: ClientOption[];
  today: string;
  canDelete: boolean;
}) {
  const [editing, setEditing] = React.useState<PaymentRowData | null>(null);
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <div className="space-y-3">
        {groups.map((g) => (
          <section key={g.key} aria-labelledby={`day-${g.key}`} className="glass rounded-card">
            <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <h2 id={`day-${g.key}`} className="truncate text-[18px] font-medium leading-tight tracking-[-0.02em] first-letter:uppercase">{g.label}</h2>
                <p className="mt-0.5 text-[13px] text-ink-3">{g.count === 1 ? "1 cobro" : `${g.count} cobros`}</p>
              </div>
              <p className="display-num shrink-0 text-[26px]" aria-label={`Subtotal del día ${g.totalLabel}`}><Figure value={g.totalLabel} /></p>
            </header>
            <ul className="divide-y divide-line px-2 py-1.5 sm:px-3">
              {g.rows.map((p) => (
                <Row
                  key={p.id}
                  p={p}
                  onOpen={() => {
                    setEditing(p);
                    setOpen(true);
                  }}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <PaymentDialog open={open} onOpenChange={setOpen} payment={editing} options={options} today={today} canDelete={canDelete} />
    </>
  );
}
