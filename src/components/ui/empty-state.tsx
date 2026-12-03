import * as React from "react";
import { cn } from "@/lib/format";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-14 text-center", className)}>
      <div className="relative mb-5 grid size-16 place-items-center rounded-[1.25rem] bg-brand-100 text-brand-700">
        <span className="absolute -right-1.5 -top-1.5 size-3 rounded-full bg-brand-200" aria-hidden />
        <span className="absolute -bottom-1 -left-2 size-2 rounded-full bg-brand-200" aria-hidden />
        <span className="[&>svg]:size-7">{icon}</span>
      </div>
      <h3 className="text-xl">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-ink-3">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
