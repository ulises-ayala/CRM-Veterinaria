"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./button";
import { ConfirmDialog } from "./confirm-dialog";
import type { ActionResult } from "@/lib/schemas";

export function DeleteButton({
  action,
  redirectTo,
  title,
  description,
  successMessage,
}: {
  action: () => Promise<ActionResult>;
  redirectTo: string;
  title: string;
  description: string;
  successMessage: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  return (
    <>
      <Button variant="ghost" size="sm" className="text-danger-ink hover:bg-danger-soft hover:text-danger-ink" onClick={() => setOpen(true)}>
        <Trash2 className="size-3.5" aria-hidden /> Eliminar
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        confirmLabel="Sí, eliminar"
        danger
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            const res = await action();
            if (!res.ok) return void toast.error(res.error);
            toast.success(successMessage);
            setOpen(false);
            router.push(redirectTo);
          })
        }
      />
    </>
  );
}
