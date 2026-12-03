"use client";

import * as React from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/format";

export const DropdownMenu = Menu.Root;
export const DropdownTrigger = Menu.Trigger;

export function DropdownContent({ className, ...props }: React.ComponentProps<typeof Menu.Content>) {
  return (
    <Menu.Portal>
      <Menu.Content
        align="end"
        sideOffset={6}
        className={cn(
          "z-[70] min-w-[200px] origin-[var(--radix-dropdown-menu-content-transform-origin)] rounded-[0.9rem] border border-line bg-surface p-1.5 shadow-lg",
          "data-[state=open]:animate-[dialog-in_160ms_var(--ease-out)_both]",
          className,
        )}
        {...props}
      />
    </Menu.Portal>
  );
}

export function DropdownItem({ className, danger, ...props }: React.ComponentProps<typeof Menu.Item> & { danger?: boolean }) {
  return (
    <Menu.Item
      className={cn(
        "flex cursor-pointer select-none items-center gap-2.5 rounded-[0.55rem] px-3 py-2 text-sm font-medium outline-none transition-colors",
        "data-[highlighted]:bg-sunken [&>svg]:size-4 [&>svg]:text-ink-3",
        danger ? "text-danger-ink data-[highlighted]:bg-danger-soft [&>svg]:text-danger-ink" : "text-ink",
        className,
      )}
      {...props}
    />
  );
}

export const DropdownSeparator = (p: React.ComponentProps<typeof Menu.Separator>) => (
  <Menu.Separator className="my-1.5 h-px bg-line" {...p} />
);
