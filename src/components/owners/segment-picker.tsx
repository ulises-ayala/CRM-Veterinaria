"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { createSegmentAction } from "@/server/actions/owners";
import { SEGMENT_COLORS } from "@/lib/constants";
import { cn } from "@/lib/format";

export interface SegmentOption {
  id: string;
  name: string;
  color: string;
}

/** Selector múltiple de segmentos (chips) con alta rápida. Emite inputs `segmentIds` + `segmentsSent` para el FormData. */
export function SegmentPicker({ segments: initial, defaultSelected }: { segments: SegmentOption[]; defaultSelected: string[] }) {
  const [segments, setSegments] = React.useState(initial);
  const [selected, setSelected] = React.useState(new Set(defaultSelected));
  const [adding, setAdding] = React.useState(false);
  const [name, setName] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  const toggle = (id: string) =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  function create() {
    const fd = new FormData();
    fd.set("name", name);
    fd.set("color", SEGMENT_COLORS[segments.length % SEGMENT_COLORS.length]);
    startTransition(async () => {
      const res = await createSegmentAction(fd);
      if (!res.ok) return void toast.error(res.error);
      setSegments((s) => [...s, { id: res.id, name: res.name, color: res.color }]);
      setSelected((s) => new Set(s).add(res.id));
      setName("");
      setAdding(false);
      toast.success(`Segmento “${res.name}” creado`);
    });
  }

  return (
    <div>
      <input type="hidden" name="segmentsSent" value="1" />
      {[...selected].map((id) => <input key={id} type="hidden" name="segmentIds" value={id} />)}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Segmentos del cliente">
        {segments.map((s) => {
          const on = selected.has(s.id);
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(s.id)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-[background-color,border-color,transform] duration-150 active:scale-[0.97]",
                on ? "border-transparent text-ink" : "border-line-strong bg-surface text-ink-2 hover:bg-sunken",
              )}
              style={on ? { background: `color-mix(in oklch, ${s.color} 22%, white)`, borderColor: s.color } : undefined}
            >
              <span aria-hidden className="size-2 rounded-full" style={{ background: s.color }} />
              {s.name}
            </button>
          );
        })}
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-line-strong px-3 text-[13px] font-medium text-ink-3 transition-colors hover:bg-sunken hover:text-ink">
            <Plus className="size-3.5" aria-hidden strokeWidth={1.75} /> Nuevo segmento
          </button>
        )}
      </div>
      {segments.length === 0 && !adding && <p className="mt-2 text-[13px] text-ink-3">Todavía no hay segmentos. Creá el primero: “VIP”, “Criadero”, “Refugio”…</p>}
      {adding && (
        <div className="mt-2.5 flex items-center gap-2">
          <Input
            autoFocus
            value={name}
            maxLength={30}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (name.trim()) create();
              }
              if (e.key === "Escape") {
                e.stopPropagation();
                setAdding(false);
              }
            }}
            placeholder="Nombre del segmento"
            aria-label="Nombre del nuevo segmento"
            className="h-9 max-w-[14rem]"
          />
          <Button size="sm" loading={pending} disabled={!name.trim()} onClick={create}>Crear</Button>
          <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>Cancelar</Button>
        </div>
      )}
    </div>
  );
}
