import { ATTACHMENT_KIND_LABEL, ATTACHMENT_MAX_BYTES, type AttachmentKind } from "./constants";
import { extensionOf, formatBytes } from "./file-type";

/** Pre-validación en el navegador (la de verdad es la del servidor, por contenido). */
export function guessKind(file: { type: string; name: string }): AttachmentKind {
  if (file.type.startsWith("image/")) return "IMAGE";
  if (file.type.startsWith("video/")) return "VIDEO";
  if (file.type.startsWith("audio/")) return "AUDIO";
  const ext = extensionOf(file.name);
  if (["mp4", "mov", "webm"].includes(ext)) return "VIDEO";
  if (["mp3", "m4a", "wav", "ogg", "weba"].includes(ext)) return "AUDIO";
  if (["jpg", "jpeg", "png", "webp"].includes(ext)) return "IMAGE";
  return "DOCUMENT";
}

export function clientFileError(file: File): string | null {
  if (file.size === 0) return `${file.name}: el archivo está vacío.`;
  const kind = guessKind(file);
  if (file.size > ATTACHMENT_MAX_BYTES[kind]) {
    return `${file.name}: ${ATTACHMENT_KIND_LABEL[kind].toLowerCase()} de más de ${formatBytes(ATTACHMENT_MAX_BYTES[kind])}.`;
  }
  return null;
}

export type UploadResult = { ok: true } | { ok: false; error: string };

/** Sube un archivo como cuerpo crudo (streaming en el servidor) con progreso. */
export function uploadAttachment(eventId: string, file: File, onProgress?: (fraction: number) => void): Promise<UploadResult> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/attachments?eventId=${encodeURIComponent(eventId)}&name=${encodeURIComponent(file.name)}`);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText) as { ok: boolean; error?: string };
        resolve(body.ok ? { ok: true } : { ok: false, error: body.error ?? "No se pudo subir el archivo." });
      } catch {
        resolve({ ok: false, error: "No se pudo subir el archivo." });
      }
    };
    xhr.onerror = () => resolve({ ok: false, error: "Se cortó la conexión. Probá de nuevo." });
    xhr.send(file);
  });
}
