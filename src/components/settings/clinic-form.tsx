"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { Field, Input } from "@/components/ui/field";
import { updateClinicAction } from "@/server/actions/settings";
import type { FieldErrors } from "@/lib/schemas";
import { cn } from "@/lib/format";
import { BrandPreview } from "./brand-preview";

export interface ClinicFormValues {
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  reminderLeadDays: number;
  primaryColor: string;
  logoUrl: string | null;
}

const PRESETS: Array<{ group: string; items: Array<{ hex: string; name: string }> }> = [
  { group: "Celestes y azules", items: [{ hex: "#5bb5ee", name: "Celeste cielo" }, { hex: "#4aa8e8", name: "Celeste" }, { hex: "#2f8fd8", name: "Azul claro" }, { hex: "#1f6fb5", name: "Azul" }] },
  { group: "Verdes", items: [{ hex: "#2f7a67", name: "Verde salvia" }, { hex: "#3d9a5f", name: "Verde hoja" }, { hex: "#6a9a2f", name: "Verde oliva" }] },
  { group: "Violetas", items: [{ hex: "#7c5cc4", name: "Violeta" }, { hex: "#9b6fd0", name: "Lila" }] },
  { group: "Cálidos", items: [{ hex: "#e8705a", name: "Coral" }, { hex: "#d9822b", name: "Naranja" }, { hex: "#c4506f", name: "Frambuesa" }] },
];

export function ClinicForm({ clinic }: { clinic: ClinicFormValues }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [name, setName] = React.useState(clinic.name);
  const [color, setColor] = React.useState(clinic.primaryColor);
  const [logo, setLogo] = React.useState(clinic.logoUrl ?? "");
  const [logoBroken, setLogoBroken] = React.useState(false);
  const validColor = /^#[0-9a-f]{6}$/i.test(color);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updateClinicAction(fd);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.fieldErrors && Object.keys(res.fieldErrors).length ? null : res.error);
        toast.error(res.error);
        return;
      }
      setErrors({});
      setFormError(null);
      toast.success("Cambios guardados", { description: "La marca se actualizó en el panel y en el portal de los dueños." });
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 items-start gap-3 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-3">
        <Section className="glass rounded-card p-5 sm:p-6" title="Datos de la clínica" description="Aparecen en el portal de los dueños y en los avisos.">
          <div className="space-y-4">
            {formError && <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink">{formError}</p>}
            <Field label="Nombre" htmlFor="c-name" error={errors.name?.[0]}>
              <Input id="c-name" name="name" required value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Teléfono / WhatsApp" htmlFor="c-phone" error={errors.phone?.[0]} hint="Es el número del botón de contacto del portal.">
                <Input id="c-phone" name="phone" type="tel" inputMode="tel" defaultValue={clinic.phone ?? ""} placeholder="+54 9 11 1234-5678" />
              </Field>
              <Field label="Email" htmlFor="c-email" error={errors.email?.[0]}>
                <Input id="c-email" name="email" type="email" spellCheck={false} autoComplete="off" defaultValue={clinic.email ?? ""} placeholder="hola@tuveterinaria.com" aria-invalid={!!errors.email} />
              </Field>
            </div>
            <Field label="Dirección" htmlFor="c-address" error={errors.address?.[0]}>
              <Input id="c-address" name="address" defaultValue={clinic.address ?? ""} placeholder="Calle y número, localidad" />
            </Field>
            <Field label="Días de anticipación de los avisos" htmlFor="c-lead" error={errors.reminderLeadDays?.[0]} hint="Cuántos días antes del vencimiento un recordatorio pasa a “esta semana” y se avisa.">
              <Input id="c-lead" name="reminderLeadDays" type="number" inputMode="numeric" min={1} max={60} required defaultValue={clinic.reminderLeadDays} className="w-28" aria-invalid={!!errors.reminderLeadDays} />
            </Field>
          </div>
        </Section>

        <Section className="glass rounded-card p-5 sm:p-6" title="Marca" description="El color se usa en botones, selecciones y detalles; nunca como fondo de pantalla.">
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-[13px] font-medium text-ink-2" id="presets-label">Color principal</p>
              <div className="flex flex-wrap gap-x-7 gap-y-3.5" role="group" aria-labelledby="presets-label">
                {PRESETS.map((g) => (
                  <div key={g.group}>
                    <p className="mb-1.5 text-xs text-ink-2">{g.group}</p>
                    <div className="flex flex-wrap gap-2">
                      {g.items.map((p) => {
                        const on = color.toLowerCase() === p.hex;
                        return (
                          <button
                            key={p.hex}
                            type="button"
                            onClick={() => setColor(p.hex)}
                            aria-label={p.name}
                            aria-pressed={on}
                            title={p.name}
                            className={cn(
                              "grid size-10 place-items-center rounded-full border-2 transition-[transform,box-shadow] duration-150 ease-snap active:scale-90 sm:size-9",
                              on ? "border-ink shadow-sm" : "border-transparent ring-1 ring-inset ring-black/10 [@media(hover:hover)]:hover:scale-110",
                            )}
                            style={{ background: p.hex }}
                          >
                            {on && <Check className="size-4 text-white drop-shadow" aria-hidden strokeWidth={1.75} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex items-end gap-3">
              <Field label="O elegí el tuyo" htmlFor="c-color-picker">
                <input
                  id="c-color-picker"
                  type="color"
                  value={validColor ? color : "#4aa3e8"}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-10 w-16 cursor-pointer rounded-control border border-line-strong bg-field p-1"
                />
              </Field>
              <Field label="Código" htmlFor="c-color" error={errors.primaryColor?.[0]} className="flex-1">
                <Input id="c-color" name="primaryColor" value={color} onChange={(e) => setColor(e.target.value.trim())} spellCheck={false} maxLength={7} className="tnum font-mono uppercase" aria-invalid={!!errors.primaryColor || !validColor} />
              </Field>
            </div>
            <Field label="Logo (enlace a la imagen)" htmlFor="c-logo" error={errors.logoUrl?.[0]} hint="Opcional. Cuadrado, mínimo 200×200 px. Si lo dejás vacío se usa la huella.">
              <div className="flex items-center gap-3">
                {logo && !logoBroken && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logo} alt="Logo actual" width={40} height={40} className="size-10 shrink-0 rounded-[0.7rem] border border-line object-cover" onError={() => setLogoBroken(true)} />
                )}
                <Input
                  id="c-logo"
                  name="logoUrl"
                  type="url"
                  inputMode="url"
                  value={logo}
                  onChange={(e) => { setLogo(e.target.value); setLogoBroken(false); }}
                  placeholder="https://…/logo.png"
                  aria-invalid={!!errors.logoUrl || logoBroken}
                />
              </div>
              {logoBroken && <p className="mt-1.5 text-[13px] text-warn-ink">No pudimos cargar esa imagen. Revisá el enlace.</p>}
            </Field>
          </div>
        </Section>
      </div>

      <div className="xl:sticky xl:top-24 xl:self-start">
        <Section className="glass rounded-card p-5 sm:p-6" title="Así se ve" description="Se actualiza mientras elegís.">
          <BrandPreview color={color} name={name} logoUrl={logo && !logoBroken ? logo : null} />
        </Section>
        <div className="mt-5 flex justify-end">
          <Button type="submit" size="lg" loading={pending} className="w-full sm:w-auto">Guardar cambios</Button>
        </div>
      </div>
    </form>
  );
}
