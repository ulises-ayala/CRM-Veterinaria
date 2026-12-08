import { getImageProps } from "next/image";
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

/** Las capturas del panel tienen una versión de celular (`-movil.webp`, 780×1688) que se muestra debajo de 640px. */
const MOBILE_MEDIA = "(max-width: 639px)";
const hasMobileShot = (src: string) => src.startsWith("/images/product/panel-");
const mobileShot = (src: string) => src.replace(/\.webp$/, "-movil.webp");

/** Marco de captura: alto de teléfono en el celular, proporción de escritorio desde `sm`. */
export const SHOT_ASPECT = "aspect-[390/600] sm:aspect-[2720/1700]";

/**
 * Captura con dirección de arte: en el celular baja solo la versión de teléfono, en pantallas grandes solo la de escritorio.
 * Llena su contenedor (posicionado) recortando desde arriba.
 */
export function ShotPicture({
  src,
  alt,
  sizes,
  priority,
  className,
  "aria-hidden": ariaHidden,
}: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  "aria-hidden"?: boolean;
}) {
  const desktop = getImageProps({ src, alt, width: 2720, height: 1700, sizes, priority }).props;
  const cls = cn("absolute inset-0 size-full object-cover object-top", className);
  if (!hasMobileShot(src)) {
    // eslint-disable-next-line @next/next/no-img-element -- props de getImageProps (ya optimizadas)
    return <img {...desktop} alt={alt} className={cls} aria-hidden={ariaHidden} />;
  }
  const mobile = getImageProps({ src: mobileShot(src), alt, width: 780, height: 1688, sizes: "92vw", priority }).props;
  return (
    <picture>
      <source media={MOBILE_MEDIA} srcSet={mobile.srcSet} sizes="92vw" />
      <source srcSet={desktop.srcSet} sizes={sizes} />
      <img {...desktop} alt={alt} className={cls} aria-hidden={ariaHidden} />
    </picture>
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
      <div className="hidden items-center gap-1.5 px-3 pb-2 pt-1.5 sm:flex sm:px-3.5" aria-hidden>
        <span className="size-2.5 rounded-full bg-line-strong" />
        <span className="size-2.5 rounded-full bg-line-strong" />
        <span className="size-2.5 rounded-full bg-line-strong" />
        <span className="ml-2 truncate rounded-full border border-edge bg-field px-3 py-0.5 text-[11.5px] text-ink-2">{path}</span>
      </div>
      <div className={cn("relative overflow-hidden rounded-[18px] bg-surface-solid ring-1 ring-line sm:rounded-[22px]", SHOT_ASPECT)}>
        {shots.map((s, i) => (
          <ShotPicture
            key={s.src}
            src={s.src}
            alt={s.alt}
            sizes={sizes}
            priority={priority && i === active}
            aria-hidden={shots.length > 1 && i !== active ? true : undefined}
            className={cn(
              "transition-[opacity,transform] duration-500 ease-[var(--ease-out)] motion-reduce:transition-opacity",
              i === active ? "scale-100 opacity-100" : "scale-[1.012] opacity-0",
            )}
          />
        ))}
      </div>
    </div>
  );
}
