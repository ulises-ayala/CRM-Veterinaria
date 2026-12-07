"use client";

import * as React from "react";
import Link from "next/link";
import { BedDouble, Bone, ClipboardPlus, ExternalLink, Send } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { PetPhoto } from "@/components/ui/pet-photo";
import { Skeleton } from "@/components/ui/skeleton";
import { markTicketReadAction, postTicketMessageAction } from "@/server/actions/waiting";
import { SERVICE_AREA_LABEL, TICKET_STATUS_LABEL, ROLE_LABEL, type Role, type ServiceArea } from "@/lib/constants";
import { cn } from "@/lib/format";
import type { TicketView } from "@/lib/waiting";
import { TICKET_ICON, TICKET_TONE } from "./status";

interface Msg {
  id: string;
  authorId: string;
  author: string;
  role: string;
  body: string;
  at: string;
}

const QUICK = ["Ya podés pasar", "Falta cobrar", "Necesito una mano", "Paciente listo para retirar"];

const hm = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Detalle de un turno de la sala + conversación entre mostrador y profesional (se actualiza sola mientras está abierta). */
export function TicketSheet({ ticket, onClose, canHospitalize = false }: { ticket: TicketView | null; onClose: () => void; canHospitalize?: boolean }) {
  const last = React.useRef<TicketView | null>(null);
  if (ticket) last.current = ticket;
  const t = ticket ?? last.current;
  const [messages, setMessages] = React.useState<Msg[] | null>(null);
  const [me, setMe] = React.useState("");
  const [failed, setFailed] = React.useState(false);
  const [text, setText] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const listRef = React.useRef<HTMLDivElement>(null);
  const readCount = React.useRef(0);
  const id = ticket?.id;

  const load = React.useCallback(async () => {
    if (!id) return;
    try {
      const r = await fetch(`/api/sala/messages?ticket=${id}`, { cache: "no-store" });
      if (!r.ok) throw new Error();
      const d = (await r.json()) as { me: string; messages: Msg[] };
      setMe(d.me);
      setMessages(d.messages);
      setFailed(false);
      if (d.messages.length !== readCount.current) {
        readCount.current = d.messages.length;
        void markTicketReadAction(id);
      }
    } catch {
      setFailed(true);
    }
  }, [id]);

  React.useEffect(() => {
    setMessages(null);
    setText("");
    readCount.current = -1;
    if (!id) return;
    void load();
    const timer = setInterval(() => document.visibilityState === "visible" && void load(), 5_000);
    return () => clearInterval(timer);
  }, [id, load]);

  React.useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages?.length]);

  async function send(body: string) {
    if (!id || !body.trim() || sending) return;
    setSending(true);
    const res = await postTicketMessageAction(id, body);
    setSending(false);
    if (!res.ok) return void toast.error(res.error);
    setText("");
    await load();
  }

  if (!t) return null;
  const Icon = TICKET_ICON[t.status];
  const open = t.status !== "DONE" && t.status !== "LEFT";

  return (
    <Dialog open={!!ticket} onOpenChange={(o) => !o && onClose()}>
      <DialogContent side="right" title={t.petName} description="Detalle del turno en la sala y mensajes" hideTitle className="w-full max-w-[460px]">
        <div className="flex items-center gap-4 border-b border-line bg-sunken/50 px-6 pb-5 pt-6 pr-14">
          <PetPhoto species={t.species} photoUrl={t.photoUrl} name={t.petName} size="xl" className="!size-20 !rounded-[16px]" />
          <div className="min-w-0">
            <h2 className="truncate text-[24px] leading-tight">{t.petName}</h2>
            {t.ownerName && <p className="mt-0.5 truncate text-sm text-ink-2">{t.ownerName}</p>}
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone={TICKET_TONE[t.status]}><Icon className="size-3" aria-hidden />{TICKET_STATUS_LABEL[t.status]}</Badge>
              {t.priority === "URGENT" && <Badge tone="danger">Urgente</Badge>}
              <Badge>{t.serviceName ?? SERVICE_AREA_LABEL[t.area as ServiceArea] ?? t.area}</Badge>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-line px-6 py-3.5">
          <Link href={`/panel/mascotas/${t.petId}`} className={buttonClass("secondary", "sm")}><ExternalLink className="size-3.5" aria-hidden strokeWidth={1.75} /> Ver ficha</Link>
          <Link href={`/panel/mascotas/${t.petId}?evento=1`} className={buttonClass("secondary", "sm")}><ClipboardPlus className="size-3.5" aria-hidden strokeWidth={1.75} /> Registrar evento</Link>
          {canHospitalize && <Link href={`/panel/internacion?nuevo=hospitalizacion&mascota=${t.petId}&ticket=${t.id}`} className={buttonClass("secondary", "sm")}><BedDouble className="size-3.5" aria-hidden strokeWidth={1.75} /> Internar</Link>}
          <Link href={`/panel/internacion?nuevo=guarderia&mascota=${t.petId}&ticket=${t.id}`} className={buttonClass("secondary", "sm")}><Bone className="size-3.5" aria-hidden strokeWidth={1.75} /> Guardería</Link>
        </div>
        {(t.note || t.staffName) && (
          <dl className="grid gap-2 border-b border-line px-6 py-3.5 text-sm">
            {t.note && <div><dt className="text-xs text-ink-3">Nota del ingreso</dt><dd className="mt-0.5">{t.note}</dd></div>}
            {t.staffName && <div><dt className="text-xs text-ink-3">Atiende</dt><dd className="mt-0.5 font-medium">{t.staffName}</dd></div>}
          </dl>
        )}

        <div className="flex min-h-0 flex-1 flex-col">
          <h3 className="px-6 pb-2 pt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Mensajes</h3>
          <div ref={listRef} className="min-h-[120px] flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-6 pb-3" aria-live="polite" aria-label="Conversación">
            {messages === null ? (
              failed ? (
                <p className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">No pudimos cargar los mensajes. <button type="button" className="font-semibold underline" onClick={() => void load()}>Reintentar</button></p>
              ) : (
                <div aria-busy className="space-y-2.5"><Skeleton className="h-12 w-3/4" /><Skeleton className="ml-auto h-12 w-2/3" /></div>
              )
            ) : messages.length === 0 ? (
              <p className="rounded-control bg-sunken px-4 py-6 text-center text-sm text-ink-3">Todavía no hay mensajes. Escribile al mostrador o al profesional sin salir de acá.</p>
            ) : (
              messages.map((m) => {
                const mine = m.authorId === me;
                return (
                  <div key={m.id} className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
                    <p className="mb-0.5 text-[11px] text-ink-3">
                      {mine ? "Vos" : m.author} · {ROLE_LABEL[m.role as Role] ?? m.role} · <span className="tnum">{hm.format(new Date(m.at))}</span>
                    </p>
                    <p className={cn("max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[14.5px] leading-snug", mine ? "rounded-br-md bg-brand-100 text-brand-800" : "rounded-bl-md bg-sunken text-ink")}>{m.body}</p>
                  </div>
                );
              })
            )}
          </div>

          {open && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(text);
              }}
              className="border-t border-line bg-sunken/50 px-6 py-4"
            >
              <div className="mb-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Mensajes rápidos">
                {QUICK.map((q) => (
                  <button key={q} type="button" disabled={sending} onClick={() => void send(q)} className="h-7 rounded-full border border-line-strong bg-surface px-3 text-[12.5px] font-medium text-ink-2 transition-[background-color,transform] duration-150 hover:bg-sunken active:scale-[0.96] disabled:opacity-60">
                    {q}
                  </button>
                ))}
              </div>
              <div className="flex items-end gap-2">
                <label className="sr-only" htmlFor="tk-msg">Escribí un mensaje</label>
                <textarea
                  id="tk-msg"
                  value={text}
                  rows={1}
                  maxLength={500}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send(text);
                    }
                  }}
                  placeholder="Escribí un mensaje…"
                  className="max-h-28 min-h-10 w-full resize-none rounded-control border border-line-strong bg-surface px-3.5 py-2 text-[15px] placeholder:text-ink-3 focus:border-brand-700 focus:outline-none focus:ring-[3px] focus:ring-brand/30"
                />
                <Button type="submit" loading={sending} disabled={!text.trim()} aria-label="Enviar mensaje" className="shrink-0"><Send className="size-4" aria-hidden strokeWidth={1.75} /></Button>
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
