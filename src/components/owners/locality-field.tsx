import { Field, Input } from "@/components/ui/field";

/** Barrio o localidad del dueño, con sugerencias de las que ya cargó la clínica (texto libre igual). */
export function LocalityField({ id, localities, defaultValue, error }: { id: string; localities: string[]; defaultValue?: string | null; error?: string }) {
  const listId = `${id}-list`;
  return (
    <Field label="Barrio o localidad" htmlFor={id} error={error} hint="Sirve para ver de qué zonas vienen tus pacientes.">
      <Input id={id} name="locality" list={listId} autoComplete="off" placeholder="Ej: Ramos Mejía" defaultValue={defaultValue ?? ""} />
      <datalist id={listId}>
        {localities.map((l) => <option key={l} value={l} />)}
      </datalist>
    </Field>
  );
}
