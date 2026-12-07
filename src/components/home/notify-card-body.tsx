"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonClass } from "@/components/ui/button";
import { PetPhoto } from "@/components/ui/pet-photo";
import { Segmented } from "@/components/ui/segmented";
import { notifyReminderAction } from "@/server/actions/reminders";
import { cn } from "@/lib/format";

export interface NotifyItem {
  id: string;
  petId: string;
  petName: string;
  species: string;
  photoUrl: string | null;
  title: string;
  ownerId: string | null;
  ownerName: string | null;
  waHref: string | null;
  message: string;
  /** "hace 3 días" / "en 5 días" */
  relative: string;
}

export interface NotifyGroup {
  key: "OVERDUE" | "SOON";
  total: number;
  items: NotifyItem[];
}

const MAX = 5;

function WhatsAppButton({ item }: { item: NotifyItem }) {
  const [pending, startTransition] = React.useTransition();
  const label = `Avisar por WhatsApp a ${item.ownerName ?? "el dueño"}: ${item.title} de ${item.petName}`;
  const cls = "size-10 !px-0 sm:size-9";
  if (!item.waHref) {
    return (
      <Button size="icon" variant="secondary" disabled title="El dueño no tiene teléfono cargado" aria-label={label} className={cls}>
        <MessageCircle className="size-[18px]" strokeWidth={1.75} aria-hidden />
      </Button>
    );
  }
  return (
    <a
      href={item.waHref}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title="Avisar por WhatsApp"
      aria-busy={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await notifyReminderAction(item.id, "WHATSAPP", item.ownerId, item.message);
          if (!res.ok) return void toast.error(res.error);
          toast.success(`Aviso registrado a ${item.ownerName ?? "el dueño"}`, { description: `${item.title} de ${item.petName}` });
        })
      }
      className={cn(buttonClass("secondary", "icon", cls), pending && "opacity-60")}
    >
      <MessageCircle className="size-[18px] text-[oklch(0.5_0.14_150)]" strokeWidth={1.75} aria-hidden />
    </a>
  );
}

/** Cuerpo de la card "Para avisar": switch Vencidos / Esta semana + lista con WhatsApp. */
export function NotifyCardBody({ groups, totalAll }: { groups: NotifyGroup[]; totalAll: number }) {
  const [key, setKey] = React.useState<"OVERDUE" | "SOON">(groups.find((g) => g.key === "OVERDUE")?.key ?? "SOON");
  const overdue = groups.find((g) => g.key === "OVERDUE");
  const soon = groups.find((g) => g.key === "SOON");
  const current = (key === "OVERDUE" ? overdue : soon) ?? { key, total: 0, items: [] };
  const tone = key === "OVERDUE" ? "text-danger-ink" : "text-warn-ink";

  return (
    <div>
      <Segmented<"OVERDUE" | "SOON">
        label="Tipo de aviso"
        value={key}
        onChange={setKey}
        className="mb-2 max-sm:flex max-sm:w-full [&>button]:max-sm:h-9 [&>button]:max-sm:flex-1"
        options={[
          // Sobre la píldora de tinta (seleccionada) el contador va en gris claro: el color semántico no contrasta.
          { value: "OVERDUE", label: <>Vencidos <span className={cn("tnum font-semibold", key === "OVERDUE" ? "text-night-fg-2" : "text-danger-ink")}>{overdue?.total ?? 0}</span></> },
          { value: "SOON", label: <>Esta semana <span className={cn("tnum font-semibold", key === "SOON" ? "text-night-fg-2" : "text-warn-ink")}>{soon?.total ?? 0}</span></> },
        ]}
      />
      {current.items.length === 0 ? (
        <p className="rounded-control bg-sunken px-4 py-6 text-center text-sm text-ink-2">
          {key === "OVERDUE" ? "Nada vencido sin avisar." : "Nada por vencer esta semana."}
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {current.items.slice(0, MAX).map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-3">
              <PetPhoto species={r.species} photoUrl={r.photoUrl} name={r.petName} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold leading-snug">{r.title}</p>
                <p className="truncate text-[13px] text-ink-3">
                  <Link href={`/panel/mascotas/${r.petId}`} className="font-medium text-ink-2 underline-offset-4 hover:text-brand-700 hover:underline">{r.petName}</Link>
                  {r.ownerName && <> · {r.ownerName}</>}
                </p>
              </div>
              <span className={cn("shrink-0 text-[13px] font-medium tnum", tone)}>{r.relative}</span>
              <WhatsAppButton item={r} />
            </li>
          ))}
        </ul>
      )}
      <Link href="/panel/recordatorios" className={buttonClass("secondary", "md", "mt-3 w-full")}>
        Ver los {totalAll} en Recordatorios <ArrowRight className="size-4" aria-hidden strokeWidth={1.75} />
      </Link>
    </div>
  );
}
