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
    <div className={cn("flex items-start gap-3 rounded-[22px] p-3 pr-4", box, className)}>
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/75" aria-hidden>
        <Icon className="size-[18px]" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 pt-1.5">
        <p className="text-[16px] font-semibold leading-snug">{status.headline}</p>
        {status.detail && <p className="mt-1 text-[15px] leading-snug opacity-90">{status.detail}</p>}
      </div>
    </div>
  );
}
