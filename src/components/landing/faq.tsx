import { Plus } from "lucide-react";
import { FadeIn } from "./bits/fade-in";
import { Container, Sheet, SheetHeader } from "./sheet";

const FAQ = [
  { q: "¿Hay que instalar algo?", a: "No. Huella funciona en el navegador, en la compu del mostrador, en una tablet o en el celular. Entrás, cargás y listo." },
  { q: "¿Los dueños necesitan contraseña?", a: "No. Reciben un enlace mágico por email: dura 30 minutos y se usa una sola vez. Si lo necesitan de nuevo, piden otro." },
  { q: "¿Puedo pasar mis datos desde Excel u otro sistema?", a: "Sí, la migración está incluida en todos los planes, sin costo extra. Nos mandás tus planillas o la exportación de tu sistema anterior y cargamos dueños, mascotas y vacunas con vos, sin que tengas que dejar de atender." },
  { q: "¿Funciona en el celular?", a: "Sí. El portal de los dueños está pensado para el celular, y el panel de la clínica se adapta a tablet y teléfono." },
  { q: "¿Mis datos están seguros?", a: "Sí. Huella funciona en la nube con conexión cifrada y copias de seguridad automáticas. Cada clínica ve solamente lo suyo: sus pacientes, sus dueños, su agenda y su plan sanitario." },
  { q: "¿Sirve también para el petshop y las ventas?", a: "Sí. Tiene punto de venta con lector de código de barras, presupuestos y pedidos, comprobantes para imprimir y un inventario con stock, compras a proveedores y alertas de stock mínimo. Los comprobantes son internos de la clínica: no emite facturas electrónicas." },
  { q: "¿Puedo llevar la caja y las cuentas corrientes?", a: "Sí. Registrás cobros por medio de pago y egresos, cerrás la caja del día y ves las cuentas corrientes de clientes y proveedores, con la deuda por antigüedad." },
  { q: "¿Tiene internación?", a: "Sí, con guardería incluida: mapa de jaulas, evolución con signos vitales, plan de dosis con las atrasadas marcadas y cargos que van a la cuenta del cliente. Al dar el alta, la epicrisis se imprime o se manda por email." },
  { q: "¿Puedo exportar reportes a Excel?", a: "Sí. Los reportes (visitas, clientes sin actividad, deuda de clientes, ventas por rubro y vencidos) se exportan a CSV, que se abre directo en Excel, o se imprimen. También hay un análisis tipo tabla dinámica." },
  { q: "¿Cuántos usuarios y roles hay?", a: "Cada clínica suma a su equipo con tres roles: administración, veterinario y recepción. Cada uno ve lo que necesita; por ejemplo, las estadísticas son de administración y veterinarios." },
  { q: "¿Cuánto cuesta?", a: "Hay tres planes mensuales según el tamaño de tu equipo, desde USD 15 por mes, que se abonan en pesos al dólar oficial del día. Todos arrancan con 1 mes gratis y sin tarjeta." },
  { q: "¿Qué pasa cuando termina el mes de prueba?", a: "Te escribimos antes de que termine. Si te sirve, elegís el plan y seguís con todo lo que cargaste. Si no, no pagás nada: la prueba es sin tarjeta." },
  { q: "¿Puedo cambiar de plan?", a: "Sí. Podés pasar a otro plan cuando lo necesites, por ejemplo cuando se suma gente al equipo o empezás con internación." },
  { q: "¿Qué soporte tienen?", a: "Te atiende una persona por WhatsApp, no un bot. En el plan Centro el soporte es prioritario e incluye la capacitación de tu equipo." },
  { q: "¿Tiene permanencia mínima?", a: "No. Se paga mes a mes y cancelás cuando quieras. Si pagás el año completo, te regalamos 2 meses." },
  { q: "¿Cómo empiezo?", a: "Probando la demo: tiene una clínica de ejemplo con dueños, mascotas, turnos, internados, ventas y caja cargados para que la recorras sin compromiso." },
];

export function Faq() {
  return (
    <Sheet id="preguntas" labelledBy="preguntas-titulo">
      <Container>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <div>
            <div className="lg:sticky lg:top-28">
              <SheetHeader id="preguntas-titulo" eyebrow="Ayuda" title="Preguntas frecuentes">
                Lo que suelen preguntar las veterinarias antes de probar.
              </SheetHeader>
            </div>
          </div>
          <FadeIn delay={0.1}>
            {/* En el celular: un solo desplegable con todas las preguntas y sus respuestas a la vista */}
            <details className="faq-item group glass rounded-[24px] transition-colors duration-300 open:bg-white/85 sm:hidden">
              <summary className="flex cursor-pointer items-center justify-between gap-4 rounded-[24px] py-4 pl-6 pr-4 text-[17px] font-semibold tracking-[-0.01em]">
                Ver las {FAQ.length} preguntas
                <span className="pill-white grid size-10 shrink-0 place-items-center rounded-full text-ink transition-[transform,background-color,color] duration-300 ease-[var(--ease-out)] group-open:rotate-45 group-open:bg-night group-open:text-night-fg">
                  <Plus className="size-4" strokeWidth={1.75} aria-hidden />
                </span>
              </summary>
              <dl className="divide-y divide-line px-6 pb-3">
                {FAQ.map((f) => (
                  <div key={f.q} className="py-4">
                    <dt className="text-[16px] font-semibold leading-snug tracking-[-0.01em] text-ink">{f.q}</dt>
                    <dd className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{f.a}</dd>
                  </div>
                ))}
              </dl>
            </details>

            {/* Desde sm: una pregunta por desplegable */}
            <div className="hidden space-y-2 sm:block">
              {FAQ.map((f) => (
                <details key={f.q} className="faq-item group glass rounded-[24px] transition-colors duration-300 open:bg-white/85">
                  <summary className="flex cursor-pointer items-center justify-between gap-6 rounded-[24px] py-4 pl-6 pr-4 text-[19px] font-semibold tracking-[-0.01em]">
                    {f.q}
                    <span className="pill-white grid size-10 shrink-0 place-items-center rounded-full text-ink transition-[transform,background-color,color] duration-300 ease-[var(--ease-out)] group-open:rotate-45 group-open:bg-night group-open:text-night-fg">
                      <Plus className="size-4" strokeWidth={1.75} aria-hidden />
                    </span>
                  </summary>
                  <p className="max-w-xl pb-6 pl-6 pr-16 text-[16px] leading-relaxed text-ink-2">{f.a}</p>
                </details>
              ))}
            </div>
          </FadeIn>
        </div>
      </Container>
    </Sheet>
  );
}
