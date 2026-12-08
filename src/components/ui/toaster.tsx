"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      closeButton
      gap={10}
      offset={20}
      toastOptions={{
        classNames: {
          toast:
            "!rounded-[20px] !border !border-edge !bg-[var(--pop)] !backdrop-blur-xl !text-ink !shadow-pop !font-sans !text-sm !p-4",
          title: "!font-semibold",
          description: "!text-ink-2",
          success: "[&_[data-icon]]:!text-ok",
          error: "[&_[data-icon]]:!text-danger",
          closeButton: "!bg-white !border-edge !text-ink-2",
        },
      }}
    />
  );
}
