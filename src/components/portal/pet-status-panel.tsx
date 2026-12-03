import { AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { cn } from "@/lib/format";
import type { PortalStatus } from "@/lib/portal-copy";

const TONES = {
  ok: { box: "bg-ok-soft text-ok-ink", Icon: CheckCircle2 },
  warn: { box: "bg-warn-soft text-warn-ink", Icon: Clock },
  danger: { box: "bg-danger-soft text-danger-ink", Icon: AlertCircle },
  neutral: { box: "bg-sunken text-ink-2", Icon: CheckCircle2 },
} as const;

/** Estado sanitario en una frase cálida. Color + ícono + texto (nunca solo color). */
export function PetStatusPanel({ status, className }: { status: PortalStatus; className?: string }) {
  const { box, Icon } = TONES[status.tone];
  return (
    <div className={cn("flex items-start gap-3 rounded-[0.95rem] px-4 py-3.5", box, className)}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className="text-[15px] font-semibold leading-snug">{status.headline}</p>
        {status.detail && <p className="mt-0.5 text-[13.5px] leading-snug opacity-90">{status.detail}</p>}
      </div>
    </div>
  );
}
