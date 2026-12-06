import { BellRing, CircleCheck, CircleX, MailCheck } from "lucide-react";
import { cn } from "@/lib/format";
import type { ApptData } from "./types";

/** Estado del aviso al dueño: avisado, confirmó o canceló desde el link. Ícono + texto, nunca solo color. */
export function NoticeBadges({ appt, className, compact }: { appt: ApptData; className?: string; compact?: boolean }) {
  const items: { key: string; label: string; icon: typeof BellRing; tone: string }[] = [];
  if (appt.ownerResponse === "CONFIRMED") items.push({ key: "c", label: "Confirmó por link", icon: CircleCheck, tone: "bg-ok-soft text-ok-ink" });
  else if (appt.ownerResponse === "CANCELLED") items.push({ key: "x", label: "Canceló por link", icon: CircleX, tone: "bg-danger-soft text-danger-ink" });
  if (appt.emailNotified) items.push({ key: "e", label: "Aviso por email", icon: MailCheck, tone: "bg-sunken text-ink-2" });
  else if (appt.notices > 0) items.push({ key: "w", label: "Avisado", icon: BellRing, tone: "bg-sunken text-ink-2" });
  if (items.length === 0) return null;
  return (
    <span className={cn("flex flex-wrap items-center gap-1", className)}>
      {items.map(({ key, label, icon: Icon, tone }) => (
        <span key={key} className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", tone)} title={label}>
          <Icon className="size-3" aria-hidden />
          <span className={compact ? "sr-only" : undefined}>{label}</span>
        </span>
      ))}
    </span>
  );
}
