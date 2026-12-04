import { Check } from "lucide-react";
import { cn } from "@/lib/format";

/** Burbuja estilo WhatsApp: `clinic` (blanca, entrante) o `reply` (verde, saliente). */
export function WaBubble({ from, children, className, time }: { from: "clinic" | "reply"; children: React.ReactNode; className?: string; time?: string }) {
  return (
    <p
      className={cn(
        "w-fit max-w-[19rem] px-3.5 py-2.5 text-[14px] leading-snug shadow-pop",
        from === "clinic" ? "rounded-2xl rounded-bl-md bg-white text-ink" : "rounded-2xl rounded-br-md bg-[#d9fdd3] text-[#0b2e13]",
        className,
      )}
    >
      {children}
      <span className="ml-2 inline-flex translate-y-[3px] items-center gap-0.5 align-baseline text-[10.5px] text-ink-3">
        {time ?? (from === "clinic" ? "10:42" : "10:44")}
        {from === "reply" && <Check className="size-3 text-[#34a0d8]" strokeWidth={3} aria-hidden />}
      </span>
    </p>
  );
}
