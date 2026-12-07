import { Mail, MessageCircle, Smartphone, BellOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export interface NotificationItem {
  id: string;
  channel: string;
  status: string;
  body: string;
  dateLabel: string; // "03/12/2026 14:30"
  context: string | null; // "Antirrábica de Luna" / "Turno de Luna"
}

const CHANNEL = {
  EMAIL: { label: "Email", icon: Mail },
  WHATSAPP: { label: "WhatsApp", icon: MessageCircle },
  IN_APP: { label: "En la app", icon: Smartphone },
} as const;

/** Historial de avisos enviados (ficha de mascota y de dueño). */
export function NotificationHistory({ items, emptyText }: { items: NotificationItem[]; emptyText: string }) {
  if (items.length === 0) {
    return <EmptyState icon={<BellOff  strokeWidth={1.75} />} title="Sin avisos todavía" description={emptyText} className="py-8" />;
  }
  return (
    <ul className="mt-2 divide-y divide-line pb-1">
      {items.map((n) => {
        const c = CHANNEL[n.channel as keyof typeof CHANNEL] ?? CHANNEL.IN_APP;
        const Icon = c.icon;
        return (
          <li key={n.id} className="py-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <Icon className="size-3.5 text-ink-3" aria-hidden />
              <span className="text-sm font-semibold">{c.label}</span>
              {n.status === "FAILED" && <Badge tone="danger">No se pudo enviar</Badge>}
              <span className="tnum ml-auto text-xs text-ink-3">{n.dateLabel}</span>
            </div>
            {n.context && <p className="mt-0.5 text-[13px] font-medium text-ink-2">{n.context}</p>}
            <p className="mt-0.5 line-clamp-2 text-[13px] text-ink-3">{n.body}</p>
          </li>
        );
      })}
    </ul>
  );
}
