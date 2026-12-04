import { cn } from "@/lib/format";
import { BlurTitle } from "./bits/title";

type Tone = "paper" | "night" | "sunken" | "deep";

const TONES: Record<Tone, string> = {
  paper: "text-ink",
  night: "night-scope bg-night text-night-fg",
  sunken: "bg-sunken text-ink",
  deep: "night-scope bg-[color-mix(in_oklch,var(--night)_80%,black)] text-night-fg",
};

/** Sección de ancho completo. Las oscuras (night/deep) se montan con esquinas redondeadas arriba. */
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
  const dark = tone === "night" || tone === "deep";
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        "relative scroll-mt-20 py-20 sm:py-28",
        dark && "-mt-8 rounded-t-[32px] sm:-mt-12 sm:rounded-t-[48px]",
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

/** Cabecera de sección: eyebrow opcional, título y párrafo corto. */
export function SheetHeader({
  id,
  title,
  dark,
  eyebrow,
  children,
  className,
}: {
  id: string;
  title: React.ReactNode;
  dark?: boolean;
  eyebrow?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("max-w-[46rem]", className)}>
      {eyebrow && <p className={cn("mb-4 text-[12px] font-semibold uppercase tracking-[0.08em]", dark ? "text-brand" : "text-brand-800")}>{eyebrow}</p>}
      <h2 id={id} className={cn("text-[36px] leading-[1] tracking-[-0.045em] sm:text-[56px]", dark ? "text-night-fg" : "text-ink")}>
        {typeof title === "string" ? <BlurTitle text={title} /> : title}
      </h2>
      {children && <div className={cn("mt-5 max-w-[34rem] text-[16px] leading-relaxed sm:text-[17px]", dark ? "text-night-fg-2" : "text-ink-2")}>{children}</div>}
    </div>
  );
}
