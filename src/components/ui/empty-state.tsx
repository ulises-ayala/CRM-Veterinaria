import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/format";

/** Estado vacío: ilustración (ruta de imagen) o ícono + frase humana + CTA. */
export function EmptyState({
  icon,
  illustration,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  /** Ruta de imagen (public/images/illustrations/…). Tiene prioridad sobre `icon`. */
  illustration?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-14 text-center", className)}>
      {illustration ? (
        <Image src={illustration} alt="" width={200} height={160} className="mb-5 h-auto w-44 select-none sm:w-52" />
      ) : (
        icon && (
          <div className="mb-5 grid size-16 place-items-center rounded-2xl bg-apricot-soft text-apricot-ink">
            <span className="[&>svg]:size-7">{icon}</span>
          </div>
        )
      )}
      <h3 className="text-2xl">{title}</h3>
      {description && <p className="mt-2 max-w-sm text-sm text-ink-3">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
