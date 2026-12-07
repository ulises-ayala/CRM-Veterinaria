"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Mail, Plus, ShoppingCart, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { PosProduct } from "@/server/services/catalog";
import { sendStayReportAction, stopOrderAction } from "@/server/actions/stays";
import { ChargesDialog, type ChargeItem } from "./charges-dialog";

export function StopOrderButton({ stayId, orderId, drug }: { stayId: string; orderId: string; drug: string }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      loading={pending}
      aria-label={`Suspender ${drug}`}
      onClick={() =>
        startTransition(async () => {
          const res = await stopOrderAction(stayId, orderId);
          if (!res.ok) return void toast.error(res.error);
          toast.success(`${drug} suspendido`, { description: "Ya no genera dosis nuevas." });
          router.refresh();
        })
      }
    >
      <Square className="size-3.5" aria-hidden strokeWidth={1.75} /> Suspender
    </Button>
  );
}

export function SendReportButton({ stayId, hasEmail }: { stayId: string; hasEmail: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  return (
    <Button
      variant="secondary"
      loading={pending}
      disabled={!hasEmail}
      title={hasEmail ? undefined : "El dueño no tiene email cargado"}
      onClick={() =>
        startTransition(async () => {
          const res = await sendStayReportAction(stayId);
          if (!res.ok) return void toast.error(res.error);
          toast.success(`Informe enviado a ${res.ownerName}`, { description: `Salió a ${res.to} con el link al portal.` });
          router.refresh();
        })
      }
    >
      <Mail className="size-4" aria-hidden strokeWidth={1.75} /> Enviar por email
    </Button>
  );
}

export function ChargesButton({ stayId, petName, catalog, items }: { stayId: string; petName: string; catalog: PosProduct[]; items: ChargeItem[] }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        {items.length ? <ShoppingCart className="size-4" aria-hidden strokeWidth={1.75} /> : <Plus className="size-4" aria-hidden strokeWidth={1.75} />} {items.length ? "Editar cargos" : "Cargar productos"}
      </Button>
      <ChargesDialog open={open} onOpenChange={setOpen} stayId={stayId} petName={petName} catalog={catalog} items={items} />
    </>
  );
}
