import Image from "next/image";
import { cn } from "@/lib/format";
import { FadeIn } from "./bits/fade-in";

/**
 * Sección del landing.
 * - `plain`: suelta sobre el fondo claro.
 * - `stage`: adentro de un gran panel de vidrio, separado de los bordes de la ventana (como los paneles de la referencia).
 */
export function Sheet({
  tone = "plain",
  id,
  labelledBy,
  className,
  children,
}: {
  tone?: "plain" | "stage";
  id?: string;
  labelledBy?: string;
  className?: string;
  children: React.ReactNode;
}) {
  if (tone === "stage") {
    return (
      <section id={id} aria-labelledby={labelledBy} className="relative scroll-mt-20 px-2 py-4 sm:px-4 sm:py-8">
        <div className={cn("glass mx-auto max-w-[1408px] rounded-[28px] py-16 sm:rounded-[44px] sm:py-24", className)}>{children}</div>
      </section>
    );
  }
  return (
    <section id={id} aria-labelledby={labelledBy} className={cn("relative scroll-mt-20 py-20 sm:py-28", className)}>
      {children}
    </section>
  );
}

export function Container({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-[1240px] px-5 sm:px-10", className)}>{children}</div>;
}

/** Etiqueta de sección: píldora blanca con canto y un punto de marca. */
export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("pill-white inline-flex h-8 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium text-ink-2", className)}>
      <span className="size-1.5 rounded-full bg-brand" aria-hidden />
      {children}
    </p>
  );
}

/** Cabecera de sección: etiqueta, título grande y liviano en dos tonos (`muted` = segunda parte en gris) y bajada corta. */
export function SheetHeader({
  id,
  title,
  muted,
  eyebrow,
  children,
  center,
  className,
}: {
  id: string;
  title: string;
  muted?: string;
  eyebrow?: string;
  children?: React.ReactNode;
  center?: boolean;
  className?: string;
}) {
  return (
    <FadeIn className={cn("max-w-[48rem]", center && "mx-auto text-center", className)}>
      {eyebrow && <Eyebrow className="mb-6">{eyebrow}</Eyebrow>}
      <h2 id={id} className="text-[38px] leading-[1.02] tracking-[-0.045em] text-ink sm:text-[56px] lg:text-[64px]">
        {title}
        {muted && <span className="text-ink-3"> {muted}</span>}
      </h2>
      {children && (
        <div className={cn("mt-5 max-w-[36rem] text-[16px] leading-relaxed text-ink-2 sm:text-[18px]", center && "mx-auto")}>{children}</div>
      )}
    </FadeIn>
  );
}

/**
 * Marco de vidrio para una captura real del panel: canto blanco, barra de navegador clarita y la imagen con su propio radio.
 * `stack` apila varias capturas en el mismo marco y muestra solo `active` (fundido).
 */
export function ShotFrame({
  shots,
  active = 0,
  path = "huella.app/panel",
  sizes,
  priority,
  className,
}: {
  shots: Array<{ src: string; alt: string }>;
  active?: number;
  path?: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("glass rounded-[24px] p-1.5 sm:rounded-[30px] sm:p-2", className)}>
      <div className="flex items-center gap-1.5 px-3 pb-2 pt-1.5 sm:px-3.5" aria-hidden>
        <span className="size-2.5 rounded-full bg-line-strong" />
        <span className="size-2.5 rounded-full bg-line-strong" />
        <span className="size-2.5 rounded-full bg-line-strong" />
        <span className="ml-2 truncate rounded-full border border-edge bg-field px-3 py-0.5 text-[11.5px] text-ink-2">{path}</span>
      </div>
      <div className="relative aspect-[2720/1700] overflow-hidden rounded-[18px] bg-surface-solid ring-1 ring-line sm:rounded-[22px]">
        {shots.map((s, i) => (
          <Image
            key={s.src}
            src={s.src}
            alt={s.alt}
            fill
            sizes={sizes}
            priority={priority && i === active}
            aria-hidden={shots.length > 1 && i !== active ? true : undefined}
            className={cn(
              "object-cover object-top transition-[opacity,transform] duration-500 ease-[var(--ease-out)] motion-reduce:transition-opacity",
              i === active ? "scale-100 opacity-100" : "scale-[1.012] opacity-0",
            )}
          />
        ))}
      </div>
    </div>
  );
}
