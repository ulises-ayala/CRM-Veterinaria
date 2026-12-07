"use client";

import * as React from "react";
import { Camera, CheckCircle2, Paperclip, RotateCw, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ATTACHMENT_ACCEPT } from "@/lib/constants";
import { formatBytes } from "@/lib/file-type";
import { cn } from "@/lib/format";
import { FileIcon } from "./file-icon";
import type { QueueItem } from "./use-attachment-queue";

/** Zona para soltar archivos + selector + "Sacar foto" (cámara trasera en el celular) + lista de lo que se va a subir. */
export function AttachmentDropzone({
  items,
  onAdd,
  onRemove,
  onRetry,
  compact,
  disabled,
  id,
}: {
  items: QueueItem[];
  onAdd: (files: FileList | File[]) => void;
  onRemove: (id: string) => void;
  onRetry?: (item: QueueItem) => void;
  compact?: boolean;
  disabled?: boolean;
  id?: string;
}) {
  const fileRef = React.useRef<HTMLInputElement>(null);
  const camRef = React.useRef<HTMLInputElement>(null);
  const [over, setOver] = React.useState(false);

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) onAdd(e.target.files);
    e.target.value = "";
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          if (disabled) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!disabled && e.dataTransfer.files.length) onAdd(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center gap-3 rounded-card border border-dashed px-4 text-center transition-colors duration-150",
          compact ? "py-4" : "py-5",
          over ? "border-brand-700 bg-brand-50" : "border-line-strong bg-sunken/50",
        )}
      >
        <UploadCloud className={cn("size-6", over ? "text-brand-700" : "text-ink-3")} aria-hidden strokeWidth={1.75} />
        <p className="text-[13px] text-ink-2">
          {over ? "Soltá los archivos acá" : "Arrastrá fotos, informes, audios o videos"}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button variant="secondary" size="sm" disabled={disabled} onClick={() => fileRef.current?.click()}>
            <Paperclip className="size-3.5" aria-hidden strokeWidth={1.75} /> Elegir archivos
          </Button>
          <Button variant="secondary" size="sm" disabled={disabled} className="hidden [@media(pointer:coarse)]:inline-flex" onClick={() => camRef.current?.click()}>
            <Camera className="size-3.5" aria-hidden strokeWidth={1.75} /> Sacar foto
          </Button>
        </div>
        <p className="text-xs text-ink-3">Imágenes 15 MB · PDF y documentos 20 MB · audio 20 MB · video 100 MB</p>
        <input ref={fileRef} id={id} type="file" multiple accept={ATTACHMENT_ACCEPT} className="sr-only" tabIndex={-1} onChange={pick} data-testid="attachment-input" />
        <input ref={camRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={pick} />
      </div>

      {items.length > 0 && (
        <ul className="mt-3 space-y-2" aria-label="Archivos para subir">
          {items.map((it) => (
            <li key={it.id} className="flex items-center gap-3 rounded-control border border-edge bg-white/70 p-2 pr-2.5">
              <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-[8px] bg-sunken text-ink-3">
                {it.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={it.previewUrl} alt="" className="size-full object-cover" />
                ) : (
                  <FileIcon kind={it.kind} fileName={it.file.name} className="size-5" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{it.file.name}</p>
                {it.status === "error" ? (
                  <p role="alert" className="truncate text-xs text-danger-ink">{it.error}</p>
                ) : (
                  <p className="tnum text-xs text-ink-3">
                    {formatBytes(it.file.size)}
                    {it.status === "uploading" && ` · subiendo ${Math.round(it.progress * 100)}%`}
                    {it.status === "done" && " · listo"}
                  </p>
                )}
                {it.status === "uploading" && (
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuenow={Math.round(it.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-brand transition-[width] duration-150" style={{ width: `${Math.max(4, it.progress * 100)}%` }} />
                  </div>
                )}
              </div>
              {it.status === "done" ? (
                <CheckCircle2 className="size-5 shrink-0 text-ok" aria-label="Subido" strokeWidth={1.75} />
              ) : it.status === "error" && onRetry ? (
                <button type="button" onClick={() => onRetry(it)} aria-label={`Reintentar ${it.file.name}`} className="grid size-8 place-items-center rounded-full text-ink-3 hover:bg-sunken hover:text-ink">
                  <RotateCw className="size-4" strokeWidth={1.75} />
                </button>
              ) : null}
              {it.status !== "uploading" && it.status !== "done" && (
                <button type="button" onClick={() => onRemove(it.id)} aria-label={`Quitar ${it.file.name}`} className="grid size-8 place-items-center rounded-full text-ink-3 hover:bg-sunken hover:text-ink">
                  <X className="size-4" strokeWidth={1.75} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
