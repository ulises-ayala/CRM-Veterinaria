import { cn } from "@/lib/format";

type Tone = "paper" | "night" | "sunken" | "deep";

const TONES: Record<Tone, string> = {
  paper: "paper-grain border-t border-line-strong/50 text-ink",
  night: "night-scope bg-night text-night-fg",
  sunken: "border-t border-line-strong/50 bg-sunken text-ink",
  deep: "night-scope bg-[color-mix(in_oklch,var(--night)_80%,black)] text-night-fg",
};

/** Hoja grande con esquinas superiores redondeadas que se monta sobre la sección anterior. */
export function Sheet({
  tone,
  id,
  labelledBy,
  className,
  children,
}: {
  tone: Tone;
  id?: string;
  labelledBy?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        "relative -mt-10 rounded-t-[40px] pb-32 pt-24 sm:-mt-16 sm:rounded-t-[64px] sm:pb-44 sm:pt-32",
        TONES[tone],
        className,
      )}
    >
      {children}
    </section>
  );
}

export function Container({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-[1240px] px-5 sm:px-10", className)}>{children}</div>;
}

/** Cabecera asimétrica: titular grande a la izquierda, párrafo corto a la derecha alineado al pie. */
export function SheetHeader({
  id,
  title,
  dark,
  children,
  className,
}: {
  id: string;
  title: React.ReactNode;
  dark?: boolean;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-1 items-end gap-6 md:grid-cols-[1.35fr_1fr] md:gap-16", className)}>
      <h2 id={id} className={cn("text-[40px] leading-[0.98] tracking-[-0.045em] sm:text-[64px]", dark ? "text-night-fg" : "text-ink")}>
        {title}
      </h2>
      {children && (
        <div className={cn("max-w-[34rem] text-[15px] leading-relaxed sm:text-[17px] md:pb-2", dark ? "text-night-fg-2" : "text-ink-2")}>{children}</div>
      )}
    </div>
  );
}
