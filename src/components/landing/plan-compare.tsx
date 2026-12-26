import { Check, Plus } from "lucide-react";
import { cn } from "@/lib/format";

/** Valor por plan: incluido, no incluido o un texto (ej: cantidad de usuarios). Orden: Consultorio, Clínica, Centro. */
type Value = boolean | string;
type Row = [feature: string, consultorio: Value, clinica: Value, centro: Value];

const PLAN_NAMES = ["Consultorio", "Clínica", "Centro"] as const;
const ALL: [true, true, true] = [true, true, true];
const FROM_CLINICA: [false, true, true] = [false, true, true];

/**
 * Comparación completa de los planes, por área. Tiene que coincidir con PLANS (pricing-plans.tsx):
 * Consultorio = atención, avisos y portal; Clínica suma internación, ventas, caja y estadísticas; Centro suma acompañamiento.
 */
const GROUPS: { title: string; rows: Row[] }[] = [
  {
    title: "Equipo y acceso",
    rows: [
      ["Usuarios", "Hasta 2", "Hasta 6", "Ilimitados"],
      ["Clientes y pacientes ilimitados", ...ALL],
      ["Roles: administración, veterinario y recepción", ...ALL],
      ["En la compu, la tablet y el celular, sin instalar nada", ...ALL],
    ],
  },
  {
    title: "Pacientes e historia clínica",
    rows: [
      ["Fichas de dueños y mascotas, con foto", ...ALL],
      ["Historia clínica en línea de tiempo, con adjuntos", ...ALL],
      ["Peso con gráfico de evolución", ...ALL],
      ["Vacunas y desparasitaciones con la próxima dosis calculada", ...ALL],
      ["Plan sanitario propio de la clínica", ...ALL],
      ["Ficha clínica y certificados de vacunación y desparasitación para imprimir", ...ALL],
      ["Recetas y consentimientos informados, listos para imprimir y firmar", ...ALL],
      ["Transferir una mascota a otro dueño", ...ALL],
    ],
  },
  {
    title: "Agenda y sala de espera",
    rows: [
      ["Agenda por profesional: día, semana o lista", ...ALL],
      ["Tipos de servicio con horarios propios", ...ALL],
      ["Aviso del turno por email, con confirmación del dueño", ...ALL],
      ["Sala de espera por servicio, con urgencias primero", ...ALL],
      ["Mensajes entre recepción y consultorio, y pantalla para la TV", ...ALL],
    ],
  },
  {
    title: "Avisos y portal de los dueños",
    rows: [
      ["Recordatorios automáticos de vacunas y controles", ...ALL],
      ["Mensaje de WhatsApp ya escrito, sin costo extra", ...ALL],
      ["Avisos por email", ...ALL],
      ["Portal de los dueños con la marca de tu clínica", ...ALL],
    ],
  },
  {
    title: "Internación y guardería",
    rows: [
      ["Mapa de jaulas: internación, aislamiento y guardería", ...FROM_CLINICA],
      ["Evolución con signos vitales y curva de temperatura", ...FROM_CLINICA],
      ["Plan de dosis con las atrasadas marcadas", ...FROM_CLINICA],
      ["Cargos a la cuenta del cliente y epicrisis al alta", ...FROM_CLINICA],
      ["Calendario de reservas de guardería", ...FROM_CLINICA],
    ],
  },
  {
    title: "Ventas e inventario",
    rows: [
      ["Punto de venta con lector de código de barras", ...FROM_CLINICA],
      ["Varios medios de pago y descuentos por comprobante", ...FROM_CLINICA],
      ["Presupuestos, pedidos y comprobantes para imprimir", ...FROM_CLINICA],
      ["Stock, kardex y alertas de stock mínimo", ...FROM_CLINICA],
      ["Compras a proveedores que actualizan costo y stock", ...FROM_CLINICA],
    ],
  },
  {
    title: "Caja y cuentas corrientes",
    rows: [
      ["Cobros por medio de pago y egresos por concepto", ...FROM_CLINICA],
      ["Cierre de caja diario", ...FROM_CLINICA],
      ["Cuentas corrientes de clientes y proveedores", ...FROM_CLINICA],
      ["Deuda por antigüedad y ranking de deudores", ...FROM_CLINICA],
    ],
  },
  {
    title: "Estadísticas y reportes",
    rows: [
      ["Indicadores de clientes, visitas, vacunas y ventas", ...FROM_CLINICA],
      ["Reportes listos, para imprimir o exportar a Excel", ...FROM_CLINICA],
      ["Análisis tipo tabla dinámica", ...FROM_CLINICA],
    ],
  },
  {
    title: "Servicio",
    rows: [
      ["Migración de tus datos desde Excel u otro sistema", ...ALL],
      ["Actualizaciones y copias de seguridad", ...ALL],
      ["Soporte por WhatsApp", "Incluido", "Incluido", "Prioritario"],
      ["Capacitación para tu equipo", false, false, true],
      ["Acompañamiento en la puesta en marcha", false, false, true],
    ],
  },
];

function Cell({ value }: { value: Value }) {
  if (value === true) {
    return (
      <span className="mx-auto grid size-6 place-items-center rounded-full bg-night text-night-fg">
        <Check className="size-3.5" strokeWidth={3} aria-hidden />
        <span className="sr-only">Incluido</span>
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="text-ink-3">
        <span aria-hidden>—</span>
        <span className="sr-only">No incluido</span>
      </span>
    );
  }
  return <span className="text-[11.5px] font-medium leading-tight text-ink sm:text-[14px]">{value}</span>;
}

/** Desplegable con la tabla completa. Va dentro de la sección negra de planes, en un subárbol `.dark`. */
export function PlanCompare() {
  return (
    <details className="faq-item group mt-10">
      <summary className="pill-white mx-auto flex h-12 w-fit cursor-pointer items-center gap-3 rounded-full pl-5 pr-1.5 text-[15px] font-medium text-ink">
        <span className="group-open:hidden">Compará todo lo que incluye cada plan</span>
        <span className="hidden group-open:inline">Ocultar la comparación</span>
        <span className="grid size-9 place-items-center rounded-full bg-night text-night-fg transition-transform duration-300 ease-[var(--ease-out)] group-open:rotate-45" aria-hidden>
          <Plus className="size-4" strokeWidth={1.75} />
        </span>
      </summary>

      <div className="glass -mx-2 mt-6 rounded-[24px] p-1.5 sm:mx-0 sm:rounded-[28px] sm:p-4">
        <table className="w-full border-separate border-spacing-0 text-left">
          <caption className="sr-only">Comparación de lo que incluye cada plan</caption>
          <thead>
            <tr>
              <th scope="col" className="sticky top-16 z-10 rounded-l-[18px] bg-[oklch(0.18_0.006_250)] px-3 py-3 text-[13px] font-medium text-ink-3 sm:px-4">
                <span className="sr-only">Función</span>
              </th>
              {PLAN_NAMES.map((name, i) => (
                <th
                  key={name}
                  scope="col"
                  className={cn(
                    "sticky top-16 z-10 w-[62px] bg-[oklch(0.18_0.006_250)] px-0 py-3 text-center text-[11.5px] font-semibold text-ink sm:w-36 sm:px-1 sm:text-[15px]",
                    i === PLAN_NAMES.length - 1 && "rounded-r-[18px]",
                  )}
                >
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          {GROUPS.map((g) => (
            <tbody key={g.title}>
              <tr>
                <th scope="colgroup" colSpan={4} className="px-3 pb-2 pt-7 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-brand sm:px-4">
                  {g.title}
                </th>
              </tr>
              {g.rows.map(([feature, ...values]) => (
                <tr key={feature}>
                  <th scope="row" className="border-t border-line py-3 pl-3 pr-2 text-[14px] font-normal leading-snug text-ink-2 sm:px-4 sm:text-[15px]">
                    {feature}
                  </th>
                  {values.map((v, i) => (
                    <td key={PLAN_NAMES[i]} className="border-t border-line px-0 py-3 text-center sm:px-1">
                      <Cell value={v} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </details>
  );
}
