import * as React from "react";
import { splitHighlight } from "@/lib/history-search";

/** Texto con las coincidencias de la búsqueda marcadas. Sin término devuelve el texto tal cual. */
export function Highlight({ text, term }: { text: string; term?: string }) {
  if (!term || !term.trim()) return <>{text}</>;
  return (
    <>
      {splitHighlight(text, term).map((p, i) =>
        p.match ? (
          <mark key={i} className="rounded-[3px] bg-apricot-soft px-0.5 text-ink [box-decoration-break:clone]">
            {p.text}
          </mark>
        ) : (
          <React.Fragment key={i}>{p.text}</React.Fragment>
        ),
      )}
    </>
  );
}
