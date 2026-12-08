import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/format";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "soft" | "night" | "whatsapp" | "money" | "schedule" | "dangerSoft";
type Size = "sm" | "md" | "lg" | "icon";

/**
 * Cada variante comunica una intención (DESIGN.md §9):
 * tinta = acción principal · blanco = neutra · marca = portal/dueño · verde = WhatsApp ·
 * manteca = cobros · índigo = agenda · brasa = borrar.
 * Las de color son un tinte suave de la paleta con un canto fino del mismo tono (`tone-edge`, globals.css).
 */
const variants: Record<Variant, string> = {
  primary: "bg-night text-night-fg hover:bg-night-2",
  night: "bg-night text-night-fg hover:bg-night-2",
  secondary: "pill-white text-ink hover:bg-white",
  soft: "tone-edge bg-brand-100 text-brand-800 [--tone:var(--brand)] hover:bg-brand-200",
  whatsapp: "tone-edge bg-ok-soft text-ok-ink [--tone:var(--ok)] hover:bg-[color-mix(in_oklch,var(--ok)_16%,var(--ok-soft))]",
  money: "tone-edge bg-apricot-soft text-apricot-ink [--tone:var(--apricot-ink)] hover:bg-[color-mix(in_oklch,var(--apricot)_45%,var(--apricot-soft))]",
  schedule: "tone-edge bg-info-soft text-info-ink [--tone:var(--info)] hover:bg-[color-mix(in_oklch,var(--info)_16%,var(--info-soft))]",
  dangerSoft: "tone-edge bg-danger-soft text-danger-ink [--tone:var(--danger)] hover:bg-[color-mix(in_oklch,var(--danger)_16%,var(--danger-soft))]",
  ghost: "text-ink-2 hover:bg-sunken hover:text-ink",
  danger: "bg-danger text-snow hover:bg-danger-ink",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3.5 text-[13px] gap-1.5 rounded-full",
  md: "h-10 px-5 text-sm gap-2 rounded-full",
  lg: "h-12 px-7 text-[15px] gap-2 rounded-full",
  icon: "h-10 w-10 rounded-full",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cn(
    "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-medium",
    "transition-[translate,scale,background-color,border-color,color,box-shadow] duration-200 ease-snap",
    // Hover (solo con mouse): sube 1px y el ícono crece apenas. Al apretar, se hunde.
    "[@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-px",
    "[&_svg]:transition-[scale] [&_svg]:duration-200 [&_svg]:ease-snap [@media(hover:hover)_and_(pointer:fine)]:hover:[&_svg]:scale-110",
    "active:translate-y-0 active:scale-[0.97] motion-reduce:!translate-y-0 motion-reduce:[&_svg]:!scale-100",
    "disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    extra,
  );
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, className, children, disabled, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, className)}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});
