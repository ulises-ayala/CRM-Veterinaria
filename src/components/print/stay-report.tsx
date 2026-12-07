import { Letterhead, SignatureBlock } from "./letterhead";
import { PatientBlock } from "./certificate";
import { Facts, PrintHeading } from "./print-sheet";
import { ORDER_ROUTE_LABEL, STAY_KIND_LABEL, type OrderRoute, type StayKind } from "@/lib/constants";
import { formatDate, formatDateTime, todayDate } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { formatQty } from "@/lib/sales-math";
import { chargeableNights } from "@/lib/stays";
import type { StayReport } from "@/server/services/stay-report";

const nf = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });

function Block({ title, text }: { title: string; text: string | null | undefined }) {
  if (!text) return null;
  return (
    <div className="print-avoid">
      <PrintHeading>{title}</PrintHeading>
      <p className="whitespace-pre-line text-[13px] leading-relaxed">{text}</p>
    </div>
  );
}

/** Informe de alta (epicrisis) de una internación, o comprobante de estadía de una guardería. */
export function StayReportDoc({ stay, signerName }: { stay: StayReport; signerName?: string | null }) {
  const tz = stay.clinic.timezone;
  const kind = stay.kind as StayKind;
  const hospital = kind === "HOSPITALIZATION";
  const end = stay.dischargedAt ?? new Date();
  const nights = chargeableNights(stay.admittedAt, end, tz);
  const vitals = stay.entries.filter((e) => e.temperatureC != null || e.heartRate != null || e.respRate != null || e.weightKg != null);
  const items = stay.sale?.items ?? [];
  return (
    <>
      <Letterhead clinic={stay.clinic} title={hospital ? "Informe de alta · Epicrisis" : "Comprobante de estadía"} issued={formatDate(todayDate(tz))} />
      <PatientBlock pet={stay.pet} today={todayDate(tz)} />

      <div className="print-avoid">
        <PrintHeading>{hospital ? "Internación" : "Estadía en guardería"}</PrintHeading>
        <div className="grid gap-x-8 sm:grid-cols-2 print:grid-cols-2">
          <Facts
            items={[
              ["Tipo", STAY_KIND_LABEL[kind]],
              ["Ingreso", formatDateTime(stay.admittedAt, tz)],
              ["Egreso", stay.dischargedAt ? formatDateTime(stay.dischargedAt, tz) : null],
              [hospital ? "Días" : "Noches", String(nights)],
            ]}
          />
          <Facts
            items={[
              ["Motivo", stay.reason],
              ["Jaula", stay.kennel?.name],
              ["Responsable", stay.responsible?.name],
              ["Alta dada por", stay.dischargedBy?.name],
            ]}
          />
        </div>
      </div>

      {hospital ? (
        <>
          <Block title="Diagnóstico" text={stay.dischargeDiagnosis ?? stay.diagnosis} />
          <Block title="Tratamiento realizado" text={stay.dischargeTreatment} />
          <Block title="Evolución" text={stay.dischargeEvolution} />
        </>
      ) : (
        <>
          <Block title="Plan de comida" text={stay.foodPlan} />
          <Block title="Pertenencias entregadas" text={stay.belongings} />
          <Block title="Cómo estuvo" text={stay.dischargeEvolution} />
        </>
      )}

      {hospital && stay.orders.length > 0 && (
        <div className="print-avoid">
          <PrintHeading>Medicación indicada</PrintHeading>
          <table className="w-full text-left text-[12px]">
            <thead><tr className="border-b border-line text-ink-3"><th className="py-1 font-medium">Fármaco</th><th className="font-medium">Dosis</th><th className="font-medium">Vía</th><th className="font-medium">Frecuencia</th><th className="text-right font-medium">Dosis dadas</th></tr></thead>
            <tbody>
              {stay.orders.map((o) => (
                <tr key={o.id} className="border-b border-line/60">
                  <td className="py-1 font-medium">{o.drug}</td><td>{o.dose}</td><td>{ORDER_ROUTE_LABEL[o.route as OrderRoute] ?? o.route}</td><td>cada {o.everyHours} h</td><td className="tnum text-right">{o._count.administrations}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {hospital && vitals.length > 0 && (
        <div className="print-avoid">
          <PrintHeading>Signos vitales registrados</PrintHeading>
          <table className="w-full text-left text-[12px]">
            <thead><tr className="border-b border-line text-ink-3"><th className="py-1 font-medium">Fecha y hora</th><th className="font-medium">Temp.</th><th className="font-medium">FC</th><th className="font-medium">FR</th><th className="font-medium">Peso</th></tr></thead>
            <tbody>
              {vitals.slice(-14).map((e) => (
                <tr key={e.id} className="border-b border-line/60">
                  <td className="tnum py-1">{formatDateTime(e.at, tz)}</td>
                  <td className="tnum">{e.temperatureC != null ? `${nf(e.temperatureC)} °C` : "—"}</td>
                  <td className="tnum">{e.heartRate != null ? `${e.heartRate} lpm` : "—"}</td>
                  <td className="tnum">{e.respRate != null ? `${e.respRate} rpm` : "—"}</td>
                  <td className="tnum">{e.weightKg != null ? `${nf(e.weightKg)} kg` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Block title={hospital ? "Indicaciones para la casa" : "Recomendaciones"} text={stay.homeInstructions} />
      {stay.followUpDate && (
        <div className="print-avoid">
          <PrintHeading>Control posterior</PrintHeading>
          <p className="tnum text-[13px] font-medium">{formatDate(stay.followUpDate)}</p>
        </div>
      )}

      {stay.sale && items.length > 0 && (
        <div className="print-avoid">
          <PrintHeading>Detalle de cobro</PrintHeading>
          <table className="w-full text-left text-[12px]">
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className="border-b border-line/60">
                  <td className="py-1">{i.description}{i.qtyMilli !== 1000 && <span className="text-ink-3"> × {formatQty(i.qtyMilli, i.unitLabel)}</span>}</td>
                  <td className="tnum text-right font-medium">{formatARS(i.lineTotalCents)}</td>
                </tr>
              ))}
              <tr><td className="pt-2 font-semibold">Total</td><td className="tnum pt-2 text-right text-[14px] font-semibold">{formatARS(stay.sale.totalCents)}</td></tr>
              {stay.sale.balanceCents > 0 && <tr><td className="text-ink-3">Saldo en cuenta corriente</td><td className="tnum text-right">{formatARS(stay.sale.balanceCents)}</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <SignatureBlock name={signerName ?? stay.dischargedBy?.name} role={hospital ? "Médico veterinario" : "Responsable de guardería"} />
    </>
  );
}
