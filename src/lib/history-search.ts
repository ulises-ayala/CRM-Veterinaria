/** Búsqueda de palabras dentro de la historia clínica: sin tildes, sin mayúsculas, todas las palabras tienen que aparecer. */

function foldChar(ch: string): string {
  const f = ch.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  // Mantener el largo 1:1 con el texto original para poder resaltar por posición.
  return f.length === 1 ? f : ch.toLowerCase().length === 1 ? ch.toLowerCase() : ch;
}

export function foldText(s: string): string {
  let out = "";
  for (const ch of s) out += ch.length === 1 ? foldChar(ch) : ch;
  return out;
}

export function searchWords(term: string): string[] {
  return foldText(term)
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean)
    .slice(0, 6);
}

/** ¿El conjunto de textos contiene todas las palabras del término? (en cualquiera de ellos) */
export function matchesTerm(parts: Array<string | null | undefined>, term: string): boolean {
  const words = searchWords(term);
  if (words.length === 0) return true;
  const hay = foldText(parts.filter(Boolean).join(" \n "));
  return words.every((w) => hay.includes(w));
}

export interface HighlightPart {
  text: string;
  match: boolean;
}

/** Parte `text` en tramos, marcando las apariciones de las palabras del término. */
export function splitHighlight(text: string, term: string): HighlightPart[] {
  const words = searchWords(term);
  if (!text || words.length === 0) return [{ text, match: false }];
  const hay = foldText(text);
  const ranges: Array<[number, number]> = [];
  for (const w of words) {
    let i = hay.indexOf(w);
    while (i !== -1) {
      ranges.push([i, i + w.length]);
      i = hay.indexOf(w, i + w.length);
    }
  }
  if (ranges.length === 0) return [{ text, match: false }];
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  const parts: HighlightPart[] = [];
  let at = 0;
  for (const [s, e] of merged) {
    if (s > at) parts.push({ text: text.slice(at, s), match: false });
    parts.push({ text: text.slice(s, e), match: true });
    at = e;
  }
  if (at < text.length) parts.push({ text: text.slice(at), match: false });
  return parts;
}

export interface SearchableEvent {
  typeName: string;
  notes: string | null;
  batch: string | null;
  staffName?: string | null;
  attachmentNames: string[];
}

export function eventMatches(e: SearchableEvent, term: string): boolean {
  return matchesTerm([e.typeName, e.notes, e.batch, e.staffName, ...e.attachmentNames], term);
}
