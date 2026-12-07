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
            "!rounded-[20px] !border !border-edge !bg-[oklch(0.975_0.003_250/0.9)] !backdrop-blur-xl !text-ink !shadow-pop !font-sans !text-sm !p-4",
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
