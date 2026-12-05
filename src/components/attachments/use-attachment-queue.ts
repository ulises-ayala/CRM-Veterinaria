"use client";

import * as React from "react";
import { toast } from "sonner";
import { clientFileError, guessKind, uploadAttachment } from "@/lib/attachments-client";
import type { AttachmentKind } from "@/lib/constants";

export interface QueueItem {
  id: string;
  file: File;
  kind: AttachmentKind;
  previewUrl: string | null;
  status: "queued" | "uploading" | "done" | "error";
  progress: number;
  error?: string;
}

/** Cola de archivos por subir: valida, genera vistas previas y sube en serie con progreso. */
export function useAttachmentQueue() {
  const [items, setItems] = React.useState<QueueItem[]>([]);
  const urls = React.useRef(new Set<string>());

  React.useEffect(() => {
    const set = urls.current;
    return () => set.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const patch = React.useCallback((id: string, p: Partial<QueueItem>) => setItems((cur) => cur.map((i) => (i.id === id ? { ...i, ...p } : i))), []);

  const add = React.useCallback((files: FileList | File[] | null) => {
    if (!files) return [];
    const added: QueueItem[] = [];
    for (const file of Array.from(files)) {
      const err = clientFileError(file);
      if (err) {
        toast.error(err);
        continue;
      }
      const kind = guessKind(file);
      let previewUrl: string | null = null;
      if (kind === "IMAGE") {
        previewUrl = URL.createObjectURL(file);
        urls.current.add(previewUrl);
      }
      added.push({ id: `${file.name}-${file.size}-${crypto.randomUUID()}`, file, kind, previewUrl, status: "queued", progress: 0 });
    }
    if (added.length) setItems((cur) => [...cur, ...added]);
    return added;
  }, []);

  const remove = React.useCallback((id: string) => {
    setItems((cur) => {
      const gone = cur.find((i) => i.id === id);
      if (gone?.previewUrl) {
        URL.revokeObjectURL(gone.previewUrl);
        urls.current.delete(gone.previewUrl);
      }
      return cur.filter((i) => i.id !== id);
    });
  }, []);

  const clear = React.useCallback(() => {
    urls.current.forEach((u) => URL.revokeObjectURL(u));
    urls.current.clear();
    setItems([]);
  }, []);

  /** Sube los pendientes (o los pasados) a una atención. Devuelve cuántos salieron bien y mal. */
  const upload = React.useCallback(
    async (eventId: string, only?: QueueItem[]) => {
      const todo = only ?? items.filter((i) => i.status === "queued" || i.status === "error");
      let uploaded = 0;
      let failed = 0;
      for (const it of todo) {
        patch(it.id, { status: "uploading", progress: 0, error: undefined });
        const res = await uploadAttachment(eventId, it.file, (f) => patch(it.id, { progress: f }));
        if (res.ok) {
          uploaded++;
          patch(it.id, { status: "done", progress: 1 });
        } else {
          failed++;
          patch(it.id, { status: "error", error: res.error });
        }
      }
      return { uploaded, failed };
    },
    [items, patch],
  );

  return { items, add, remove, clear, upload, busy: items.some((i) => i.status === "uploading") };
}
