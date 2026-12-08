"use client";

import * as React from "react";
import * as RadixDialog from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Download, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteAttachmentAction } from "@/server/actions/pets";
import { cn } from "@/lib/format";
import { FileIcon } from "./file-icon";
import { Highlight } from "@/components/events/highlight";

export interface AttachmentItem {
  id: string;
  kind: string;
  fileName: string;
  sizeLabel: string;
}

const url = (id: string, thumb = false) => `/media/attachments/${id}${thumb ? "?thumb=1" : ""}`;

/** Adjuntos de una atención: miniaturas con lightbox, chips de documentos y reproductores de audio y video. */
export function AttachmentGallery({ items, canDelete, highlight }: { items: AttachmentItem[]; canDelete: boolean; highlight?: string }) {
  const router = useRouter();
  const images = items.filter((i) => i.kind === "IMAGE");
  const others = items.filter((i) => i.kind !== "IMAGE");
  const [lightbox, setLightbox] = React.useState<number | null>(null);
  const [toDelete, setToDelete] = React.useState<AttachmentItem | null>(null);
  const [pending, startTransition] = React.useTransition();

  if (items.length === 0) return null;

  const confirmDelete = () => {
    const target = toDelete;
    if (!target) return;
    startTransition(async () => {
      const res = await deleteAttachmentAction(target.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Se eliminó ${target.fileName}`);
      setToDelete(null);
      setLightbox(null);
      router.refresh();
    });
  };

  return (
    <div className="mt-3 space-y-2.5">
      {images.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Imágenes adjuntas">
          {images.map((img, i) => (
            <li key={img.id} className="group/img relative">
              <button
                type="button"
                onClick={() => setLightbox(i)}
                aria-label={`Ver imagen ${img.fileName}`}
                className="block size-[84px] overflow-hidden rounded-control border border-edge bg-sunken transition-[transform,border-color] duration-150 hover:border-line-strong active:scale-[0.97] sm:size-[92px]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url(img.id, true)} alt={img.fileName} loading="lazy" className="size-full object-cover" />
              </button>
              {canDelete && <DeleteChip name={img.fileName} onClick={() => setToDelete(img)} />}
            </li>
          ))}
        </ul>
      )}

      {others.map((a) => (
        <div key={a.id} className="group/att relative">
          {a.kind === "AUDIO" ? (
            <div className="rounded-control border border-edge bg-white/70 p-2.5">
              <p className="mb-1.5 flex items-center gap-2 truncate text-[13px] font-medium text-ink-2">
                <FileIcon kind={a.kind} fileName={a.fileName} className="size-4 shrink-0 text-ink-3" />
                <span className="truncate"><Highlight text={a.fileName} term={highlight} /></span>
                <span className="tnum shrink-0 font-normal text-ink-3">{a.sizeLabel}</span>
              </p>
              <audio controls preload="none" src={url(a.id)} className="h-10 w-full" />
            </div>
          ) : a.kind === "VIDEO" ? (
            <div className="max-w-md overflow-hidden rounded-control border border-line bg-night">
              <video controls preload="metadata" src={url(a.id)} className="aspect-video w-full bg-black" />
              <p className="flex items-center gap-2 truncate bg-surface-solid px-3 py-2 text-[13px] font-medium text-ink-2">
                <FileIcon kind={a.kind} fileName={a.fileName} className="size-4 shrink-0 text-ink-3" />
                <span className="truncate"><Highlight text={a.fileName} term={highlight} /></span>
                <span className="tnum shrink-0 font-normal text-ink-3">{a.sizeLabel}</span>
              </p>
            </div>
          ) : (
            <a
              href={url(a.id)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-2.5 rounded-control border border-edge bg-white/70 py-2 pl-3 pr-4 text-sm transition-[border-color,background-color,transform] duration-150 hover:bg-white active:scale-[0.985]"
            >
              <FileIcon kind={a.kind} fileName={a.fileName} className="size-[18px] shrink-0 text-brand-700" />
              <span className="min-w-0 truncate font-medium"><Highlight text={a.fileName} term={highlight} /></span>
              <span className="tnum shrink-0 text-xs text-ink-3">{a.sizeLabel}</span>
            </a>
          )}
          {canDelete && <DeleteChip name={a.fileName} onClick={() => setToDelete(a)} className={a.kind === "DOCUMENT" ? "right-1.5 top-1/2 -translate-y-1/2" : undefined} />}
        </div>
      ))}

      <Lightbox images={images} index={lightbox} onIndex={setLightbox} canDelete={canDelete} onDelete={setToDelete} />

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="¿Eliminar este archivo?"
        description={`Se borra ${toDelete?.fileName ?? "el archivo"} de la historia clínica. No se puede deshacer.`}
        confirmLabel="Sí, eliminar"
        danger
        loading={pending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function DeleteChip({ name, onClick, className }: { name: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Eliminar ${name}`}
      className={cn(
        "absolute -right-1.5 -top-1.5 grid size-7 place-items-center rounded-full glass-pop text-ink-3 shadow-pop transition-[opacity,color,transform] duration-150",
        "hover:text-danger-ink focus-visible:opacity-100 active:scale-95",
        "opacity-0 group-hover/img:opacity-100 group-hover/att:opacity-100 [@media(hover:none)]:opacity-100",
        className,
      )}
    >
      <Trash2 className="size-3.5" aria-hidden strokeWidth={1.75} />
    </button>
  );
}

function Lightbox({
  images,
  index,
  onIndex,
  canDelete,
  onDelete,
}: {
  images: AttachmentItem[];
  index: number | null;
  onIndex: (i: number | null) => void;
  canDelete: boolean;
  onDelete: (a: AttachmentItem) => void;
}) {
  const open = index !== null && !!images[index];
  const cur = open ? images[index!] : null;
  const go = React.useCallback((d: number) => onIndex(index === null ? null : (index + d + images.length) % images.length), [index, images.length, onIndex]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);

  return (
    <RadixDialog.Root open={open} onOpenChange={(o) => !o && onIndex(null)}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="dialog-overlay keep-night fixed inset-0 z-[80] bg-night/90" />
        <RadixDialog.Content className="dialog-content keep-night fixed inset-0 z-[80] flex flex-col focus:outline-none" aria-describedby={undefined}>
          <RadixDialog.Title className="sr-only">{cur?.fileName ?? "Imagen"}</RadixDialog.Title>
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-night-fg">
            <p className="min-w-0 truncate text-sm font-medium">
              {cur?.fileName} <span className="tnum ml-2 text-night-fg-2">{index !== null ? index + 1 : 0} / {images.length}</span>
            </p>
            <div className="flex items-center gap-1.5">
              {cur && (
                <a href={url(cur.id)} download={cur.fileName} aria-label="Descargar" className="grid size-10 place-items-center rounded-control text-night-fg transition-colors hover:bg-snow/10">
                  <Download className="size-[18px]" aria-hidden strokeWidth={1.75} />
                </a>
              )}
              {cur && canDelete && (
                <button type="button" aria-label="Eliminar imagen" onClick={() => onDelete(cur)} className="grid size-10 place-items-center rounded-control text-night-fg transition-colors hover:bg-snow/10">
                  <Trash2 className="size-[18px]" aria-hidden strokeWidth={1.75} />
                </button>
              )}
              <RadixDialog.Close aria-label="Cerrar" className="grid size-10 place-items-center rounded-control text-night-fg transition-colors hover:bg-snow/10">
                <X className="size-5" strokeWidth={1.75} />
              </RadixDialog.Close>
            </div>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6" onClick={(e) => e.target === e.currentTarget && onIndex(null)}>
            {cur && (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={cur.id} src={url(cur.id)} alt={cur.fileName} className="max-h-full max-w-full rounded-[10px] object-contain" />
            )}
            {images.length > 1 && (
              <>
                <button type="button" onClick={() => go(-1)} aria-label="Imagen anterior" className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-snow/10 text-night-fg transition-[background-color,transform] hover:bg-snow/20 active:scale-95">
                  <ChevronLeft className="size-5" strokeWidth={1.75} />
                </button>
                <button type="button" onClick={() => go(1)} aria-label="Imagen siguiente" className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-snow/10 text-night-fg transition-[background-color,transform] hover:bg-snow/20 active:scale-95">
                  <ChevronRight className="size-5" strokeWidth={1.75} />
                </button>
              </>
            )}
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
