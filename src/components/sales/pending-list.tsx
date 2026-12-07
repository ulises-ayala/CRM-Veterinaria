"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Phone, Receipt, Stethoscope, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PetPhoto } from "@/components/ui/pet-photo";
import { Figure } from "@/components/charts/panel-kit";
import { cancelOpenSaleAction } from "@/server/actions/sales";
import { formatARS } from "@/lib/money";
import { formatSaleNumber } from "@/lib/sales-math";

export interface PendingRow {
  id: string;
  number: number;
  source: "ORDER" | "PRESALE" | string;
  totalCents: number;
  summary: string;
  moreCount: number;
  ownerName: string | null;
  pet: { id: string; name: string; species: string; photoUrl: string | null } | null;
  eventLabel: string | null;
  sellerName: string | null;
  note: string | null;
  /** "hace 25 min" */
  ago: string;
}

export function PendingList({ rows }: { rows: PendingRow[] }) {
  const router = useRouter();
  const [discard, setDiscard] = React.useState<PendingRow | null>(null);
  const [pending, startTransition] = React.useTransition();
  return (
    <>
      <ul className="glass divide-y divide-line rounded-card px-5 sm:px-6">
        {rows.map((r) => {
          const order = r.source === "ORDER";
          return (
            <li key={r.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:gap-4">
              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                {r.pet ? (
                  <PetPhoto species={r.pet.species} photoUrl={r.pet.photoUrl} size="lg" />
                ) : (
                  <span className="pill-white grid size-14 shrink-0 place-items-center rounded-full text-ink-2" aria-hidden><Receipt className="size-6" strokeWidth={1.75} /></span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="truncate text-[16px] font-semibold leading-tight">{[r.pet?.name, r.ownerName].filter(Boolean).join(" · ") || "Consumidor final"}</p>
                    <Badge tone="apricot">{order ? <><Stethoscope className="size-3" aria-hidden strokeWidth={1.75} /> Comanda</> : <><Phone className="size-3" aria-hidden strokeWidth={1.75} /> Preventa</>}</Badge>
                  </div>
                  <p className="mt-0.5 truncate text-[13.5px] text-ink-2">{r.summary}{r.moreCount > 0 && ` y ${r.moreCount} más`}</p>
                  <p className="mt-0.5 truncate text-[12.5px] text-ink-3">
                    <span className="tnum">{formatSaleNumber(r.number)}</span> · {r.ago}
                    {r.eventLabel && <> · {r.eventLabel}</>}
                    {r.sellerName && <> · {order ? "Cargó" : "Vendedor"}: {r.sellerName}</>}
                  </p>
                  {r.note && <p className="mt-1 text-[12.5px] italic text-ink-3">“{r.note}”</p>}
                </div>
              </div>
              <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                <p className="display-num text-[28px]"><Figure value={formatARS(r.totalCents)} /></p>
                <div className="flex items-center gap-1.5">
                  <button type="button" aria-label={`Descartar ${formatSaleNumber(r.number)}`} onClick={() => setDiscard(r)} className="pill-white grid size-10 place-items-center rounded-full text-ink-2 transition-[background-color,color,transform] duration-150 hover:bg-danger-soft hover:text-danger-ink active:scale-90"><Trash2 className="size-[18px]" aria-hidden strokeWidth={1.75} /></button>
                  <Link href={`/panel/ventas/nueva?cobrar=${r.id}`} className={buttonClass("primary", "md")}>Cobrar</Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={!!discard}
        onOpenChange={(o) => !o && setDiscard(null)}
        title="¿Descartar este pendiente?"
        description={discard ? `Se descarta ${discard.source === "ORDER" ? "la comanda" : "la preventa"} ${formatSaleNumber(discard.number)} por ${formatARS(discard.totalCents)}. No se cobra ni toca el stock.` : ""}
        confirmLabel="Sí, descartar"
        danger
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            const res = await cancelOpenSaleAction(discard!.id);
            if (!res.ok) return void toast.error(res.error);
            toast.success("Pendiente descartado");
            setDiscard(null);
            router.refresh();
          })
        }
      />
    </>
  );
}

