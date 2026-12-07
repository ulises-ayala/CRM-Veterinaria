"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Paperclip, Pencil, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { DictationTextarea } from "@/components/ui/dictation-textarea";
import { AttachmentGallery, type AttachmentItem } from "@/components/attachments/attachment-gallery";
import { AttachmentDropzone } from "@/components/attachments/attachment-dropzone";
import { useAttachmentQueue } from "@/components/attachments/use-attachment-queue";
import { updateEventAction } from "@/server/actions/pets";
import { EventOrderDialog } from "@/components/events/event-order-dialog";
import type { PosProduct } from "@/server/services/catalog";
import { formatARS } from "@/lib/money";
import { formatSaleNumber } from "@/lib/sales-math";
import { cn } from "@/lib/format";

/**
 * Adjuntos y edición de UNA atención (solo panel). Envuelve el contenido de la fila: arrastrar archivos
 * sobre la atención los sube directo; "Adjuntar" abre el selector con zona de soltar.
 */
export interface EventOrderInfo {
  saleId: string;
  number: number;
  status: string;
  totalCents: number;
}

export function EventStaffTools({
  eventId,
  typeName,
  notes,
  batch,
  showBatch,
  attachments,
  canDelete,
  highlight,
  catalog,
  order,
  children,
}: {
  eventId: string;
  typeName: string;
  notes: string | null;
  batch: string | null;
  showBatch: boolean;
  attachments: AttachmentItem[];
  canDelete: boolean;
  highlight?: string;
  /** Catálogo para la comanda; sin él no aparece "Productos". */
  catalog?: PosProduct[];
  order?: EventOrderInfo | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const queue = useAttachmentQueue();
  const [panel, setPanel] = React.useState(false);
  const [over, setOver] = React.useState(false);
  const [edit, setEdit] = React.useState(false);
  const [orderOpen, setOrderOpen] = React.useState(false);
  const depth = React.useRef(0);

  const addAndUpload = React.useCallback(
    async (files: FileList | File[]) => {
      const added = queue.add(files);
      if (added.length === 0) return;
      const { uploaded, failed } = await queue.upload(eventId, added);
      if (uploaded) {
        toast.success(uploaded === 1 ? "Archivo adjuntado" : `${uploaded} archivos adjuntados`, { description: `Quedó en la atención “${typeName}”.` });
        router.refresh();
      }
      if (failed) toast.error(failed === 1 ? "No se pudo subir un archivo. Mirá el detalle abajo." : `No se pudieron subir ${failed} archivos.`);
      if (!failed) {
        queue.clear();
        setPanel(false);
      }
    },
    [queue, eventId, typeName, router],
  );

  return (
    <div
      className={cn("relative -mx-2 rounded-card px-2 transition-[background-color,box-shadow] duration-150", over && "bg-brand-50 ring-2 ring-brand-700/50")}
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        depth.current++;
        setOver(true);
      }}
      onDragOver={(e) => e.dataTransfer.types.includes("Files") && e.preventDefault()}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setOver(false);
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        depth.current = 0;
        setOver(false);
        void addAndUpload(e.dataTransfer.files);
      }}
    >
      {children}
      {order && (
        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-[13px] text-ink-3">
          <ShoppingCart className="size-3.5" aria-hidden strokeWidth={1.75} />
          {order.status === "OPEN" ? (
            <>
              <span className="tnum font-medium text-apricot-ink">{formatARS(order.totalCents)} pendientes de cobro</span>
              <Link href={`/panel/ventas/nueva?cobrar=${order.saleId}`} className="font-medium text-brand-700 underline-offset-2 hover:underline">Cobrar</Link>
            </>
          ) : (
            <>
              <span className="tnum">Cobrado {formatARS(order.totalCents)}</span>
              <Link href={`/panel/ventas/${order.saleId}`} className="font-medium text-brand-700 underline-offset-2 hover:underline">Venta {formatSaleNumber(order.number)}</Link>
            </>
          )}
        </p>
      )}
      <AttachmentGallery items={attachments} canDelete={canDelete} highlight={highlight} />

      {(panel || queue.items.length > 0) && (
        <div className="mt-3">
          <AttachmentDropzone
            compact
            items={queue.items}
            onAdd={(f) => void addAndUpload(f)}
            onRemove={queue.remove}
            onRetry={async (it) => {
              const r = await queue.upload(eventId, [it]);
              if (r.uploaded) {
                toast.success("Archivo adjuntado");
                queue.remove(it.id);
                router.refresh();
              }
            }}
          />
        </div>
      )}

      <div className={cn("mt-2.5 flex flex-wrap items-center gap-1 transition-opacity duration-150 print:hidden", !panel && "opacity-0 focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100")}>
        <Button variant="ghost" size="sm" className="-ml-2 text-ink-3" onClick={() => setPanel((v) => !v)} aria-expanded={panel}>
          <Paperclip className="size-3.5" aria-hidden strokeWidth={1.75} /> Adjuntar
        </Button>
        {catalog && (
          <Button variant="ghost" size="sm" className="text-ink-3" onClick={() => setOrderOpen(true)}>
            <ShoppingCart className="size-3.5" aria-hidden strokeWidth={1.75} /> Productos
          </Button>
        )}
        <Button variant="ghost" size="sm" className="text-ink-3" onClick={() => setEdit(true)}>
          <Pencil className="size-3.5" aria-hidden strokeWidth={1.75} /> Editar notas
        </Button>
      </div>

      {catalog && <EventOrderDialog open={orderOpen} onOpenChange={setOrderOpen} eventId={eventId} typeName={typeName} catalog={catalog} />}
      <EditEventDialog open={edit} onOpenChange={setEdit} eventId={eventId} typeName={typeName} notes={notes} batch={batch} showBatch={showBatch} />
    </div>
  );
}

function EditEventDialog({
  open,
  onOpenChange,
  eventId,
  typeName,
  notes,
  batch,
  showBatch,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  eventId: string;
  typeName: string;
  notes: string | null;
  batch: string | null;
  showBatch: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updateEventAction(eventId, fd);
      if (!res.ok) {
        setError(res.error);
        return void toast.error(res.error);
      }
      toast.success("Atención actualizada");
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setError(null); }}>
      <DialogContent title={`Editar ${typeName}`} description="Notas y lote. La fecha y el tipo no se cambian para no alterar los recordatorios.">
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="space-y-4">
            {error && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{error}</p>}
            <Field label="Notas" htmlFor={`edit-notes-${eventId}`}>
              <DictationTextarea id={`edit-notes-${eventId}`} name="notes" defaultValue={notes ?? ""} rows={6} placeholder="Observaciones, dosis, reacciones…" />
            </Field>
            {showBatch && (
              <Field label="Lote de la vacuna" htmlFor={`edit-batch-${eventId}`}>
                <Input id={`edit-batch-${eventId}`} name="batch" defaultValue={batch ?? ""} />
              </Field>
            )}
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
            <Button type="submit" loading={pending}>Guardar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
