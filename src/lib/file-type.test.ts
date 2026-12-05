import { describe, expect, it } from "vitest";
import { detectFileType, formatBytes, sanitizeFileName } from "./file-type";

const bytes = (...n: number[]) => new Uint8Array([...n, ...new Array(32).fill(0)]);
const ascii = (s: string) => new TextEncoder().encode(s.padEnd(32, "\0"));

describe("detectFileType (magic bytes)", () => {
  it("reconoce imágenes, PDF, audio y video por contenido, sin importar el nombre", () => {
    expect(detectFileType(bytes(0xff, 0xd8, 0xff, 0xe0), "x.pdf")?.mime).toBe("image/jpeg");
    expect(detectFileType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), "x.jpg")?.kind).toBe("IMAGE");
    expect(detectFileType(ascii("%PDF-1.7\n"), "informe.bin")).toMatchObject({ kind: "DOCUMENT", mime: "application/pdf", ext: "pdf" });
    expect(detectFileType(ascii("RIFF\0\0\0\0WEBP"), "a")?.kind).toBe("IMAGE");
    expect(detectFileType(ascii("RIFF\0\0\0\0WAVE"), "a")?.kind).toBe("AUDIO");
    expect(detectFileType(ascii("\0\0\0\x18ftypisom"), "v.mp4")).toMatchObject({ kind: "VIDEO", mime: "video/mp4" });
    expect(detectFileType(ascii("\0\0\0\x18ftypqt  "), "v.mov")?.mime).toBe("video/quicktime");
    expect(detectFileType(ascii("\0\0\0\x18ftypM4A "), "n.m4a")?.kind).toBe("AUDIO");
    expect(detectFileType(ascii("ID3\x04"), "a.mp3")?.mime).toBe("audio/mpeg");
    expect(detectFileType(ascii("OggS"), "a.ogg")?.kind).toBe("AUDIO");
  });

  it("WebM: audio si lo declara audio, video si no", () => {
    const webm = bytes(0x1a, 0x45, 0xdf, 0xa3);
    expect(detectFileType(webm, "grabacion.webm", "audio/webm")?.kind).toBe("AUDIO");
    expect(detectFileType(webm, "clip.webm", "video/webm")?.kind).toBe("VIDEO");
  });

  it("rechaza ejecutables, HTML y SVG aunque el nombre o el tipo declarado digan otra cosa", () => {
    expect(detectFileType(ascii("MZ\x90\0"), "informe.pdf", "application/pdf")).toBeNull();
    expect(detectFileType(ascii("<html><script>alert(1)</script>"), "a.pdf", "application/pdf")).toBeNull();
    expect(detectFileType(ascii('<svg xmlns="http://www.w3.org/2000/svg"/>'), "a.png", "image/png")).toBeNull();
    expect(detectFileType(ascii("\x7fELF"), "a.jpg", "image/jpeg")).toBeNull();
  });

  it("los contenedores zip/ole solo valen con extensión de documento", () => {
    const zip = bytes(0x50, 0x4b, 0x03, 0x04);
    expect(detectFileType(zip, "informe.docx")?.kind).toBe("DOCUMENT");
    expect(detectFileType(zip, "app.jar")).toBeNull();
    expect(detectFileType(zip, "x.zip")).toBeNull();
    const ole = bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1);
    expect(detectFileType(ole, "a.doc")?.mime).toBe("application/msword");
    expect(detectFileType(ole, "a.msi")).toBeNull();
  });

  it("el texto plano necesita extensión txt/csv y no tener bytes nulos", () => {
    expect(detectFileType(new TextEncoder().encode("hemograma: ok\nglucosa: 90"), "res.txt")?.mime).toBe("text/plain");
    expect(detectFileType(new TextEncoder().encode("a,b\n1,2"), "res.csv")?.mime).toBe("text/csv");
    expect(detectFileType(new TextEncoder().encode("hola mundo"), "res.exe")).toBeNull();
    expect(detectFileType(bytes(65, 66, 67, 0, 68), "x.txt")).toBeNull();
  });
});

describe("sanitizeFileName", () => {
  it("quita rutas, caracteres de control y reservados", () => {
    expect(sanitizeFileName("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFileName("C:\\Users\\x\\informe:1?.pdf")).toBe("informe_1_.pdf");
    expect(sanitizeFileName("a\u0000b\nc.pdf")).toBe("abc.pdf");
    expect(sanitizeFileName("...")).toBe("archivo");
    expect(sanitizeFileName("")).toBe("archivo");
  });
  it("acota el largo conservando la extensión", () => {
    const out = sanitizeFileName(`${"a".repeat(300)}.pdf`);
    expect(out.length).toBeLessThanOrEqual(120);
    expect(out.endsWith(".pdf")).toBe(true);
  });
});

describe("formatBytes", () => {
  it("formatea en español", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(1.5 * 1024 * 1024)).toBe("1,5 MB");
    expect(formatBytes(100 * 1024 * 1024)).toBe("100 MB");
  });
});
