"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, KeyRound, MoreHorizontal, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { Field, Input, Select } from "@/components/ui/field";
import { PersonAvatar } from "@/components/ui/avatar";
import { changeStaffRoleAction, createStaffAction, deleteStaffAction, resetStaffPasswordAction, setStaffLicenseAction } from "@/server/actions/settings";
import { ROLES, ROLE_LABEL, type Role } from "@/lib/constants";
import type { FieldErrors } from "@/lib/schemas";

export interface StaffRow {
  id: string;
  name: string;
  email: string;
  role: string;
  license: string | null;
}

const ROLE_HELP: Record<Role, string> = {
  ADMIN: "Todo, incluida la configuración.",
  VET: "Todo menos configuración.",
  RECEPTION: "Todo menos borrar y configuración.",
};

function CreateForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [role, setRole] = React.useState<Role>("RECEPTION");

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await createStaffAction(fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.fieldErrors && Object.keys(res.fieldErrors).length ? null : res.error);
        toast.error(res.error);
        return;
      }
      toast.success(`${res.name} ya puede ingresar`, { description: "Pasale el email y la contraseña inicial." });
      onDone();
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="space-y-4">
        {formError && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{formError}</p>}
        <Field label="Nombre" htmlFor="s-name" error={errors.name?.[0]}><Input id="s-name" name="name" required autoFocus autoComplete="off" aria-invalid={!!errors.name} /></Field>
        <Field label="Email" htmlFor="s-email" error={errors.email?.[0]}><Input id="s-email" name="email" type="email" spellCheck={false} required autoComplete="off" aria-invalid={!!errors.email} /></Field>
        <Field label="Rol" htmlFor="s-role" error={errors.role?.[0]} hint={ROLE_HELP[role]}>
          <Select id="s-role" name="role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </Select>
        </Field>
        <Field label="Contraseña inicial" htmlFor="s-pass" error={errors.password?.[0]} hint="Mínimo 8 caracteres. Después puede pedirte que se la cambies.">
          <Input id="s-pass" name="password" type="text" required minLength={8} autoComplete="off" aria-invalid={!!errors.password} />
        </Field>
      </DialogBody>
      <DialogFooter>
        <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
        <Button type="submit" loading={pending}>Crear usuario</Button>
      </DialogFooter>
    </form>
  );
}

function ResetForm({ user, onDone }: { user: StaffRow; onDone: () => void }) {
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await resetStaffPasswordAction(user.id, fd);
      if (!res.ok) {
        setError(res.fieldErrors?.password?.[0] ?? res.error);
        return;
      }
      toast.success(`Contraseña de ${user.name} actualizada`);
      onDone();
    });
  }
  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <DialogBody>
        <Field label="Nueva contraseña" htmlFor="r-pass" error={error ?? undefined} hint="Mínimo 8 caracteres.">
          <Input id="r-pass" name="password" type="text" required minLength={8} autoFocus autoComplete="off" aria-invalid={!!error} />
        </Field>
      </DialogBody>
      <DialogFooter>
        <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
        <Button type="submit" loading={pending}>Guardar contraseña</Button>
      </DialogFooter>
    </form>
  );
}

function LicenseForm({ user, onDone }: { user: StaffRow; onDone: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const license = String(new FormData(e.currentTarget).get("license") ?? "");
    startTransition(async () => {
      const res = await setStaffLicenseAction(user.id, license);
      if (!res.ok) return setError(res.error);
      toast.success(`Matrícula de ${user.name} guardada`);
      onDone();
      router.refresh();
    });
  }
  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <DialogBody>
        <Field label="Matrícula" htmlFor="l-license" error={error ?? undefined} hint="Sale impresa en las recetas y los consentimientos.">
          <Input id="l-license" name="license" maxLength={40} defaultValue={user.license ?? ""} placeholder="Ej: MP 1234" autoFocus autoComplete="off" aria-invalid={!!error} />
        </Field>
      </DialogBody>
      <DialogFooter>
        <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
        <Button type="submit" loading={pending}>Guardar matrícula</Button>
      </DialogFooter>
    </form>
  );
}

export function StaffManager({ staff, currentUserId }: { staff: StaffRow[]; currentUserId: string }) {
  const router = useRouter();
  const [creating, setCreating] = React.useState(false);
  const [resetting, setResetting] = React.useState<StaffRow | null>(null);
  const [licensing, setLicensing] = React.useState<StaffRow | null>(null);
  const [removing, setRemoving] = React.useState<StaffRow | null>(null);
  const [pending, startTransition] = React.useTransition();

  function changeRole(u: StaffRow, role: string) {
    startTransition(async () => {
      const res = await changeStaffRoleAction(u.id, role);
      if (!res.ok) {
        toast.error(res.error);
        router.refresh(); // vuelve el selector al valor real
        return;
      }
      toast.success(`${u.name} ahora es ${ROLE_LABEL[role as Role].toLowerCase()}`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <Section
        className="glass rounded-card p-5 sm:p-6"
        title="Equipo"
        description="Quién puede entrar al panel y qué puede hacer."
        action={<Button size="sm" onClick={() => setCreating(true)}><UserPlus className="size-4" aria-hidden strokeWidth={1.75} /> Nuevo usuario</Button>}
      >
        <ul className="-mx-3 divide-y divide-line">
          {staff.map((u) => {
            const me = u.id === currentUserId;
            return (
              <li key={u.id} className="flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-control px-3 py-3 transition-colors [@media(hover:hover)]:hover:bg-sunken">
                <PersonAvatar name={u.name} />
                <div className="min-w-0 flex-1 basis-40">
                  <p className="flex flex-wrap items-center gap-2 font-medium leading-snug">
                    {u.name} {me && <Badge tone="brand">Vos</Badge>}
                  </p>
                  <p className="truncate text-[13px] text-ink-3">{u.email}{u.license && ` · ${u.license}`}</p>
                </div>
                <div className="w-44">
                  <label className="sr-only" htmlFor={`role-${u.id}`}>Rol de {u.name}</label>
                  <Select id={`role-${u.id}`} value={u.role} disabled={pending} onChange={(e) => changeRole(u, e.target.value)} className="h-10 text-sm">
                    {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </Select>
                </div>
                <DropdownMenu>
                  <DropdownTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={`Acciones para ${u.name}`}><MoreHorizontal className="size-[18px]" strokeWidth={1.75} /></Button>
                  </DropdownTrigger>
                  <DropdownContent>
                    {u.role !== "RECEPTION" && <DropdownItem onSelect={() => setLicensing(u)}><BadgeCheck strokeWidth={1.75} /> {u.license ? "Cambiar matrícula" : "Cargar matrícula"}</DropdownItem>}
                    <DropdownItem onSelect={() => setResetting(u)}><KeyRound strokeWidth={1.75} /> Cambiar contraseña</DropdownItem>
                    {!me && (
                      <>
                        <DropdownSeparator />
                        <DropdownItem danger onSelect={() => setRemoving(u)}><Trash2 strokeWidth={1.75} /> Eliminar del equipo</DropdownItem>
                      </>
                    )}
                  </DropdownContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      </Section>

      <div className="glass flex gap-3.5 rounded-card p-5 text-[13.5px] leading-relaxed text-ink-2 sm:p-6">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-ink-2" aria-hidden strokeWidth={1.75} />
        <ul className="space-y-1">
          {ROLES.map((r) => <li key={r}><strong className="text-ink">{ROLE_LABEL[r]}:</strong> {ROLE_HELP[r]}</li>)}
          <li className="pt-1 text-ink-2">Siempre tiene que quedar al menos una persona con rol de administración, y no podés eliminar tu propia cuenta.</li>
        </ul>
      </div>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent side="right" title="Nuevo usuario" description="Va a entrar al panel con su email y esta contraseña.">
          {creating && <CreateForm onDone={() => setCreating(false)} />}
        </DialogContent>
      </Dialog>
      <Dialog open={resetting !== null} onOpenChange={(o) => !o && setResetting(null)}>
        <DialogContent title={`Contraseña de ${resetting?.name ?? ""}`}>
          {resetting && <ResetForm user={resetting} onDone={() => setResetting(null)} />}
        </DialogContent>
      </Dialog>
      <Dialog open={licensing !== null} onOpenChange={(o) => !o && setLicensing(null)}>
        <DialogContent title={`Matrícula de ${licensing?.name ?? ""}`}>
          {licensing && <LicenseForm user={licensing} onDone={() => setLicensing(null)} />}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`¿Eliminar a ${removing?.name ?? ""}?`}
        description="Ya no va a poder entrar al panel. Lo que registró en las fichas se conserva."
        confirmLabel="Sí, eliminar"
        danger
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            if (!removing) return;
            const res = await deleteStaffAction(removing.id);
            if (!res.ok) return void toast.error(res.error);
            toast.success(`${removing.name} salió del equipo`);
            setRemoving(null);
            router.refresh();
          })
        }
      />
    </div>
  );
}
