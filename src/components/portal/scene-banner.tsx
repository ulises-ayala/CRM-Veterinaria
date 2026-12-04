import Image from "next/image";
import { cn } from "@/lib/format";

/** Foto de ambiente con velo `night` opcional y contenido superpuesto abajo. */
export function SceneBanner({
  src,
  alt = "",
  className,
  position = "center",
  priority,
  sizes = "(min-width: 672px) 640px, 100vw",
  children,
}: {
  src: string;
  alt?: string;
  className?: string;
  /** object-position CSS */
  position?: string;
  priority?: boolean;
  sizes?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("relative isolate overflow-hidden rounded-3xl bg-night", className)}>
      <Image src={src} alt={alt} fill priority={priority} sizes={sizes} className="-z-20 object-cover" style={{ objectPosition: position }} />
      {children && (
        <>
          <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-night/90 via-night/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 text-night-fg sm:p-8">{children}</div>
        </>
      )}
    </div>
  );
}
