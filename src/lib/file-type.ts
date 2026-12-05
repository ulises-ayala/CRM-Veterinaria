import type { AttachmentKind } from "./constants";

/** Detección de tipo de archivo por "magic bytes": lo que declara el navegador no se toma como verdad. */

export interface DetectedFile {
  kind: AttachmentKind;
  mime: string;
  /** Extensión sin punto con la que se guarda. */
  ext: string;
}

const eq = (b: Uint8Array, at: number, sig: number[]) => sig.every((v, i) => b[at + i] === v);
const ascii = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...Array.from(b.subarray(at, at + n)));

const ZIP_DOCS: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
};
const OLE_DOCS: Record<string, string> = { doc: "application/msword", xls: "application/vnd.ms-excel" };

export function extensionOf(fileName: string): string {
  const m = /\.([a-z0-9]{1,8})$/i.exec(fileName.trim());
  return m ? m[1].toLowerCase() : "";
}

function isPlainText(head: Uint8Array): boolean {
  if (head.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(head);
    return true;
  } catch {
    // Un corte en medio de un carácter multibyte no es motivo para rechazar.
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(head.subarray(0, Math.max(0, head.length - 3)));
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Devuelve el tipo real según los primeros bytes (pasá al menos 1 KB si el archivo lo tiene), o null si
 * no es un formato permitido. La extensión solo desambigua formatos contenedor (zip/ole/texto) y el
 * `declaredType` solo desempata audio/video en WebM.
 */
export function detectFileType(head: Uint8Array, fileName = "", declaredType = ""): DetectedFile | null {
  if (head.length < 4) return null;
  const ext = extensionOf(fileName);

  if (eq(head, 0, [0xff, 0xd8, 0xff])) return { kind: "IMAGE", mime: "image/jpeg", ext: "jpg" };
  if (eq(head, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { kind: "IMAGE", mime: "image/png", ext: "png" };
  if (ascii(head, 0, 4) === "RIFF" && head.length >= 12) {
    const form = ascii(head, 8, 4);
    if (form === "WEBP") return { kind: "IMAGE", mime: "image/webp", ext: "webp" };
    if (form === "WAVE") return { kind: "AUDIO", mime: "audio/wav", ext: "wav" };
    return null;
  }
  if (ascii(head.subarray(0, 1024), 0, Math.min(head.length, 1024)).includes("%PDF-")) {
    return { kind: "DOCUMENT", mime: "application/pdf", ext: "pdf" };
  }
  if (eq(head, 0, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    return OLE_DOCS[ext] ? { kind: "DOCUMENT", mime: OLE_DOCS[ext], ext } : null;
  }
  if (eq(head, 0, [0x50, 0x4b, 0x03, 0x04])) {
    return ZIP_DOCS[ext] ? { kind: "DOCUMENT", mime: ZIP_DOCS[ext], ext } : null;
  }
  if (head.length >= 12 && ascii(head, 4, 4) === "ftyp") {
    const brand = ascii(head, 8, 4);
    if (brand === "M4A " || brand === "M4B " || (ext === "m4a" && brand !== "qt  ")) return { kind: "AUDIO", mime: "audio/mp4", ext: "m4a" };
    if (brand === "qt  ") return { kind: "VIDEO", mime: "video/quicktime", ext: "mov" };
    return { kind: "VIDEO", mime: "video/mp4", ext: "mp4" };
  }
  if (eq(head, 0, [0x1a, 0x45, 0xdf, 0xa3])) {
    return declaredType.startsWith("audio/") || ext === "weba"
      ? { kind: "AUDIO", mime: "audio/webm", ext: "weba" }
      : { kind: "VIDEO", mime: "video/webm", ext: "webm" };
  }
  if (ascii(head, 0, 4) === "OggS") return { kind: "AUDIO", mime: "audio/ogg", ext: "ogg" };
  if (ascii(head, 0, 3) === "ID3" || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)) return { kind: "AUDIO", mime: "audio/mpeg", ext: "mp3" };
  if ((ext === "txt" || ext === "csv") && isPlainText(head)) {
    return { kind: "DOCUMENT", mime: ext === "csv" ? "text/csv" : "text/plain", ext };
  }
  return null;
}

/** Nombre mostrable y seguro: sin rutas, sin caracteres de control ni reservados, con largo acotado. */
export function sanitizeFileName(raw: string): string {
  let name = raw.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\\/g, "/").split("/").pop() ?? "";
  name = name.replace(/[<>:"|?*]/g, "_").replace(/\s+/g, " ").replace(/^\.+/, "").trim();
  if (name.length > 120) {
    const ext = extensionOf(name);
    const base = name.slice(0, name.length - (ext ? ext.length + 1 : 0));
    name = base.slice(0, 120 - (ext ? ext.length + 1 : 0)) + (ext ? `.${ext}` : "");
  }
  return name || "archivo";
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0).replace(".", ",")} MB`;
}
