"use client";

import * as React from "react";
import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/format";

export const Dialog = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogClose = RadixDialog.Close;

export function DialogContent({
  title,
  description,
  side,
  wide,
  className,
  closeClassName,
  children,
  hideTitle,
}: {
  title: string;
  description?: string;
  /** "right" / "left" = drawer lateral; sin valor = diálogo centrado */
  side?: "right" | "left";
  /** Con side="right": hoja ancha (≥560px) para flujos guiados. Ver `SheetContent`. */
  wide?: boolean;
  className?: string;
  /** Para fondos oscuros (drawer night) */
  closeClassName?: string;
  children: React.ReactNode;
  hideTitle?: boolean;
}) {
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="dialog-overlay fixed inset-0 z-50 bg-[oklch(0.25_0.03_250/0.34)] backdrop-blur-[3px]" />
      <RadixDialog.Content
        data-side={side}
                className={cn(
          // Vidrio que flota: más opaco para leer formularios cómodos, con desenfoque de lo que queda atrás.
          "dialog-content glass-pop fixed z-50 flex flex-col overflow-hidden shadow-pop focus:outline-none",
          side === "right" && cn("inset-y-2 right-2 w-[calc(100%-1rem)] rounded-[28px] sm:inset-y-3 sm:right-3", wide ? "max-w-[600px]" : "max-w-[480px]"),
          side === "left" && "inset-y-2 left-2 w-[290px] max-w-[85vw] rounded-[28px]",
          !side &&
            "left-1/2 top-1/2 max-h-[min(90dvh,760px)] w-[calc(100vw-2rem)] max-w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-[28px]",
          className,
        )}
      >
        <div className={cn("flex items-start justify-between gap-4 py-2 pl-6 pr-16 pt-6", hideTitle && "sr-only")}>
          <div>
            <RadixDialog.Title className="font-display text-[24px] leading-tight">
              {title}
            </RadixDialog.Title>
            {description ? (
              <RadixDialog.Description className="mt-1 text-sm text-ink-3">{description}</RadixDialog.Description>
            ) : (
              <RadixDialog.Description className="sr-only">{title}</RadixDialog.Description>
            )}
          </div>
        </div>
        <RadixDialog.Close
          aria-label="Cerrar"
          className={cn("pill-white absolute right-4 top-4 grid size-9 place-items-center rounded-full text-ink-2 transition-[background-color,color,transform] duration-150 hover:bg-white hover:text-ink active:scale-95", closeClassName)}
        >
          <X className="size-[18px]" />
        </RadixDialog.Close>
        {children}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}

export function DialogBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex-1 overflow-y-auto overscroll-contain px-6 pb-2 pt-3", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex items-center justify-end gap-2.5 border-t border-line bg-white/45 px-6 py-4", className)}
      {...props}
    />
  );
}

/** Hoja lateral ancha (≥560px) para flujos guiados (alta de mascota, etc.). */
export function SheetContent(props: Omit<React.ComponentProps<typeof DialogContent>, "side" | "wide">) {
  return <DialogContent side="right" wide {...props} />;
}
