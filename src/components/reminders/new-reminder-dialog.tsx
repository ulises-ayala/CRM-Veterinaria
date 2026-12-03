"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { SearchSelect, type SearchOption } from "@/components/ui/search-select";
import { createReminderAction } from "@/server/actions/reminders";
import type { FieldErrors } from "@/lib/schemas";

export function NewReminderDialog({
  petId,
  petName,
  pets,
  today,
  variant = "secondary",
}: {
  petId?: string;
  petName?: string;
  pets?: SearchOption[];
  today: string;
  variant?: "secondary" | "primary";
}) {
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  const [errors, setErrors] = React.useState<FieldErrors>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (petId) fd.set("petId", petId);
    startTransition(async () => {
      const res = await createReminderAction(fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        return void toast.error(res.error);
      }
      toast.success(`Recordatorio creado para el ${res.dueDate}`);
      setOpen(false);
      setErrors({});
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setErrors({}); }}>
      <DialogTrigger asChild>
        <Button variant={variant} size="sm">
          <Plus className="size-3.5" aria-hidden /> Nuevo recordatorio
        </Button>
      </DialogTrigger>
      <DialogContent title="Nuevo recordatorio" description={petName ? `Para ${petName}` : "Para recordar algo puntual, como un control post-cirugía."} className="max-w-[460px]">
        <form onSubmit={onSubmit}>
          <DialogBody className="space-y-4">
            {!petId && pets && (
              <Field label="Mascota" htmlFor="nr-pet" error={errors.petId?.[0]}>
                <SearchSelect id="nr-pet" name="petId" options={pets} placeholder="Buscar mascota…" invalid={!!errors.petId} />
              </Field>
            )}
            <Field label="¿Qué hay que recordar?" htmlFor="nr-title" error={errors.title?.[0]}>
              <Input id="nr-title" name="title" required placeholder="Ej: Control post-cirugía" autoFocus={!!petId} aria-invalid={!!errors.title} />
            </Field>
            <Field label="Fecha" htmlFor="nr-date" error={errors.dueDate?.[0]}>
              <Input id="nr-date" name="dueDate" type="date" required defaultValue={today} min={today} />
            </Field>
            <Field label="Notas" htmlFor="nr-notes">
              <Textarea id="nr-notes" name="notes" rows={2} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
            <Button type="submit" loading={pending}>Crear recordatorio</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
