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
  className,
  children,
  hideTitle,
}: {
  title: string;
  description?: string;
  /** "right" / "left" = drawer lateral; sin valor = diálogo centrado */
  side?: "right" | "left";
  className?: string;
  children: React.ReactNode;
  hideTitle?: boolean;
}) {
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="dialog-overlay fixed inset-0 z-50 bg-[oklch(0.25_0.03_60/0.38)] backdrop-blur-[2px]" />
      <RadixDialog.Content
        data-side={side}
        aria-describedby={description ? undefined : undefined}
        className={cn(
          "dialog-content fixed z-50 flex flex-col bg-surface shadow-lg focus:outline-none",
          side === "right" && "inset-y-0 right-0 w-full max-w-[480px] border-l border-line",
          side === "left" && "inset-y-0 left-0 w-[290px] max-w-[85vw] border-r border-line",
          !side &&
            "left-1/2 top-1/2 max-h-[min(90dvh,760px)] w-[calc(100vw-2rem)] max-w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-[1.25rem] border border-line",
          className,
        )}
      >
        <div className={cn("flex items-start justify-between gap-4 px-6 pb-2 pt-6", hideTitle && "sr-only")}>
          <div>
            <RadixDialog.Title className="font-display text-[22px] font-semibold leading-tight tracking-tight">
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
          className="absolute right-4 top-4 grid size-9 place-items-center rounded-full text-ink-3 transition-[background-color,color,transform] duration-150 hover:bg-sunken hover:text-ink active:scale-95"
        >
          <X className="size-[18px]" />
        </RadixDialog.Close>
        {children}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}

export function DialogBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex-1 overflow-y-auto px-6 pb-2 pt-3", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex items-center justify-end gap-2.5 border-t border-line bg-paper/60 px-6 py-4", className)}
      {...props}
    />
  );
}
