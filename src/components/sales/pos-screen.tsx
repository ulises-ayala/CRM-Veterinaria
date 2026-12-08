"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ClipboardList, Minus, Percent, Plus, ShoppingCart, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { ChoiceChips } from "@/components/finance/choice-chips";
import { ClientPicker } from "@/components/finance/client-picker";
import type { ClientOption } from "@/components/finance/payment-meta";
import type { PosProduct } from "@/server/services/catalog";
import { completeSaleAction, savePresaleAction } from "@/server/actions/sales";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABEL, type PaymentMethod } from "@/lib/constants";
import { cn } from "@/lib/format";
import { Figure } from "@/components/charts/panel-kit";
import { centsToInput, formatARS, parseAmountToCents } from "@/lib/money";
import { formatQty, manualDiscountPct, parseQty, qtyToInput, type GlobalDiscount } from "@/lib/sales-math";
import { addToCart, cartTotals, newKey, toPayloadLines, type CartLine } from "./cart";
import { ProductSearch, StockChip, exactMatch } from "./product-search";

export interface PreloadedSale {
  saleId: string;
  source: string;
  ownerId: string | null;
  petId: string | null;
  sellerId: string | null;
  eventId: string | null;
  note: string | null;
  /** "Comanda · Antirrábica de Luna" */
  label: string;
  lines: { productId: string; qtyMilli: number; unitPriceCents: number | null; discountPct: number; description: string | null }[];
}

interface PayRow {
  id: string;
  method: PaymentMethod;
  amount: string;
  touched: boolean;
}

const newPay = (method: PaymentMethod = "CASH"): PayRow => ({ id: newKey(), method, amount: "", touched: false });

export function PosScreen({
  mode,
  products,
  clients,
  staff,
  currentStaffId,
  maxDiscountPct,
  preload,
  initialClient,
  initialProductId,
}: {
  mode: "sale" | "presale";
  products: PosProduct[];
  clients: ClientOption[];
  staff: { id: string; name: string }[];
  currentStaffId: string;
  maxDiscountPct: number;
  preload?: PreloadedSale | null;
  initialClient?: string | null;
  initialProductId?: string | null;
}) {
  const router = useRouter();
  const presale = mode === "presale";
  const searchRef = React.useRef<HTMLInputElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const [pending, startTransition] = React.useTransition();
  const dirty = React.useRef(false);

  const byId = React.useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const [lines, setLines] = React.useState<CartLine[]>(() => {
    const out: CartLine[] = [];
    if (preload) {
      for (const l of preload.lines) {
        const product = byId.get(l.productId);
        if (!product) continue;
        out.push({ key: newKey(), product, qty: qtyToInput(l.qtyMilli), price: l.unitPriceCents && product.priceMode === "OPEN" ? centsToInput(l.unitPriceCents) : "", discount: l.discountPct ? String(l.discountPct) : "", description: l.description ?? "" });
      }
    }
    const first = initialProductId ? byId.get(initialProductId) : null;
    return first ? addToCart(out, first).lines : out;
  });
  const [client, setClient] = React.useState<ClientOption | null>(() => {
    if (preload?.petId) return clients.find((c) => c.petId === preload.petId) ?? null;
    if (preload?.ownerId) return clients.find((c) => c.kind === "owner" && c.ownerId === preload.ownerId) ?? null;
    return clients.find((c) => c.key === initialClient) ?? null;
  });
  const [sellerId, setSellerId] = React.useState(preload?.sellerId ?? currentStaffId);
  const [note, setNote] = React.useState(preload?.note ?? "");
  const [discOpen, setDiscOpen] = React.useState(false);
  const [discMode, setDiscMode] = React.useState<"PCT" | "AMOUNT">("PCT");
  const [discValue, setDiscValue] = React.useState("");
  const [pays, setPays] = React.useState<PayRow[]>([newPay()]);
  const [onAccount, setOnAccount] = React.useState(false);
  const [flashKey, setFlashKey] = React.useState<string | null>(null);

  // Descuento global
  const discount: GlobalDiscount = React.useMemo(() => {
    const v = discValue.trim();
    if (!v) return null;
    if (discMode === "PCT") {
      const n = Number(v.replace(",", "."));
      return Number.isFinite(n) && n > 0 && n <= 100 ? { mode: "PCT", value: n } : null;
    }
    const c = parseAmountToCents(v);
    return c && c > 0 ? { mode: "AMOUNT", value: c } : null;
  }, [discMode, discValue]);

  const { resolved, totals, hasErrors } = React.useMemo(() => cartTotals(lines, discount), [lines, discount]);
  const total = totals.totalCents;
  const discountPct = manualDiscountPct(totals.baseCents, total);
  const overCap = (totals.baseCents - total) * 100 > totals.baseCents * maxDiscountPct;

  // Pagos
  const single = pays.length === 1;
  const payCents = pays.map((p) => (p.touched ? (parseAmountToCents(p.amount) ?? 0) : single ? total : 0));
  const paidSum = payCents.reduce((n, v) => n + v, 0);
  const rest = total - paidSum;
  const cashSum = pays.reduce((n, p, i) => n + (p.method === "CASH" ? payCents[i] : 0), 0);
  const change = Math.max(-rest, 0);
  const changeOk = change <= cashSum;
  const owes = rest > 0;
  const canLeaveOnAccount = !!client?.ownerId;

  const payOk = presale || (total > 0 && changeOk && (!owes || (onAccount && canLeaveOnAccount)));
  const ready = lines.length > 0 && !hasErrors && total > 0 && !overCap && payOk;

  // Un solo cobro sin tocar sigue al total; al pasar a más de uno, se fija lo que había.
  function addPayRow() {
    setPays((rows) => {
      const fixed = rows.map((r, i) => (r.touched ? r : { ...r, touched: true, amount: payCents[i] > 0 ? centsToInput(payCents[i]) : "" }));
      return [...fixed, newPay(fixed.some((r) => r.method === "CASH") ? "DEBIT" : "CASH")];
    });
  }
  function fillRest(i: number) {
    const others = payCents.reduce((n, v, j) => (j === i ? n : n + v), 0);
    const amount = Math.max(total - others, 0);
    setPays((rows) => rows.map((r, j) => (j === i ? { ...r, touched: true, amount: amount ? centsToInput(amount) : "" } : r)));
  }

  function add(p: PosProduct, qtyMilli?: number) {
    if (p.unitMode === "UNIT" && qtyMilli && qtyMilli % 1000 !== 0) {
      toast.error(`“${p.name}” se vende por unidad entera.`);
      return;
    }
    setLines((cur) => {
      const res = addToCart(cur, p, qtyMilli ?? 1000);
      setFlashKey(res.key);
      return res.lines;
    });
    toast(p.name, { description: p.priceMode === "OPEN" ? "Ingresá el precio en el renglón." : `${formatARS(p.priceCents)}${p.unitMode === "FRACTIONAL" ? ` / ${p.unitLabel}` : ""}`,
      duration: 1400,
      // En el celular la barra fija de "Cobrar" ocupa el borde inferior: el aviso va arriba.
      position: window.matchMedia("(min-width: 1024px)").matches ? undefined : "top-center",
    });
  }

  React.useEffect(() => {
    if (!flashKey) return;
    const t = setTimeout(() => setFlashKey(null), 700);
    const el = document.querySelector<HTMLElement>(`[data-line="${flashKey}"]`);
    el?.scrollIntoView({ block: "nearest" });
    return () => clearTimeout(t);
  }, [flashKey]);

  const submit = React.useCallback(() => {
    if (!ready || pending) return;
    // El vuelto sale del efectivo: se manda lo que realmente se cobra.
    let toCut = change;
    const payments = pays
      .map((p, i) => {
        let amount = payCents[i];
        if (p.method === "CASH" && toCut > 0) {
          const cut = Math.min(toCut, amount);
          amount -= cut;
          toCut -= cut;
        }
        return { method: p.method, amountCents: amount };
      })
      .filter((p) => p.amountCents > 0);
    const payload = {
      saleId: preload?.saleId ?? null,
      source: preload?.source ?? (presale ? "PRESALE" : "COUNTER"),
      ownerId: client?.ownerId ?? null,
      petId: client?.petId ?? null,
      sellerId,
      eventId: preload?.eventId ?? null,
      lines: toPayloadLines(resolved),
      discount,
      payments: presale ? [] : payments,
      note: note.trim() || null,
    };
    startTransition(async () => {
      const res = presale ? await savePresaleAction(payload) : await completeSaleAction(payload);
      if (!res.ok) return void toast.error(res.error);
      dirty.current = false;
      if (presale) {
        toast.success(`Preventa N° ${String(res.number).padStart(4, "0")} guardada`, { description: "Quedó en Pendientes de cobro." });
        router.push("/panel/ventas?vista=pendientes");
      } else {
        const bal = "balanceCents" in res ? (res.balanceCents as number) : 0;
        toast.success(`Venta N° ${String(res.number).padStart(4, "0")} registrada · ${formatARS(res.totalCents)}`, { description: bal > 0 ? `Quedaron ${formatARS(bal)} a cuenta.` : undefined });
        router.push(`/panel/ventas/${res.id}?nueva=1`);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, pending, pays, payCents, change, client, sellerId, resolved, discount, note, presale, preload]);

  // Atajos: Ctrl/Cmd+Enter cobra, F2 vuelve al buscador. Y aviso antes de perder un carrito armado.
  dirty.current = lines.length > 0 && !preload;
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        submit();
      } else if (e.key === "F2") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [submit]);

  function updateLine(key: string, patch: Partial<CartLine>) {
    setLines((cur) => cur.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }
  function bump(l: CartLine, dir: 1 | -1) {
    const cur = parseQty(l.qty) ?? 0;
    const step = 1000;
    const next = cur + dir * step;
    if (next <= 0) return;
    updateLine(l.key, { qty: qtyToInput(next) });
  }
  function remove(key: string) {
    setLines((cur) => cur.filter((l) => l.key !== key));
    searchRef.current?.focus();
  }

  const empty = lines.length === 0;
  const confirmLabel = presale
    ? "Guardar preventa"
    : owes && onAccount
      ? `Cobrar ${formatARS(Math.max(paidSum, 0))} y dejar ${formatARS(rest)} a cuenta`
      : `Cobrar ${formatARS(total)}`;

  return (
    <div className="grid grid-cols-1 items-start gap-3 pb-24 lg:grid-cols-[minmax(0,1fr)_400px] lg:pb-0">
      {/* Carrito */}
      <section aria-label="Carrito" className="glass min-w-0 rounded-card p-5 sm:p-6">
        {preload && (
          <div className="mb-4 flex items-start gap-3 rounded-control border border-apricot/40 bg-apricot-soft px-4 py-3 text-apricot-ink">
            <ClipboardList className="mt-0.5 size-[18px] shrink-0" aria-hidden strokeWidth={1.75} />
            <p className="text-sm">
              <span className="font-semibold">{preload.label}.</span> Revisá los renglones y cobrá: el stock se descuenta recién al confirmar.
            </p>
          </div>
        )}
        <ProductSearch
          products={products}
          onAdd={add}
          inputRef={searchRef}
          autoFocus
          onMiss={(t) => {
            if (exactMatch(products, t)) return;
            toast.error(`No encontramos “${t}”`, { description: "Revisá el código o buscalo por nombre." });
          }}
        />
        <p className="mt-2.5 text-[12.5px] text-ink-3">
          Escaneá el código de barras o escribí el nombre. <kbd className="rounded border border-line-strong px-1 font-sans text-[11px]">Enter</kbd> agrega · <span className="tnum">3*código</span> carga cantidad · <kbd className="rounded border border-line-strong px-1 font-sans text-[11px]">F2</kbd> vuelve acá.
        </p>

        {empty ? (
          <div className="mt-6 flex flex-col items-center rounded-[20px] border border-dashed border-line-strong bg-white/30 px-6 py-14 text-center">
            <span className="mb-4 grid size-14 place-items-center rounded-full bg-brand-100 text-brand-800"><ShoppingCart className="size-6" aria-hidden strokeWidth={1.75} /></span>
            <h2 className="text-[22px] font-medium tracking-[-0.02em]">{presale ? "Armá la preventa" : "El carrito está vacío"}</h2>
            <p className="mt-1.5 max-w-sm text-sm text-ink-2">Escaneá un producto o buscalo arriba. Los servicios (consulta, baño, vacunas) también se cargan acá.</p>
          </div>
        ) : (
          <ul className="-mx-2 mt-5 divide-y divide-line border-t border-line sm:-mx-3">
            {resolved.map((r) => {
              const l = r.line;
              const p = l.product;
              const qty = r.qtyMilli ?? 0;
              const short = p.trackStock && r.qtyMilli !== null && qty > p.stockMilli;
              return (
                <li key={l.key} data-line={l.key} className={cn("grid gap-x-4 gap-y-2 rounded-control px-2 py-3.5 transition-colors duration-700 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:px-3", flashKey === l.key && "bg-brand-50")}>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium leading-tight">{p.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12.5px] text-ink-3">
                      <span className="tnum">{p.code}</span>
                      {p.priceMode !== "OPEN" && (
                        <span className="tnum">
                          {formatARS(p.priceCents)}{p.unitMode === "FRACTIONAL" ? ` / ${p.unitLabel}` : ""}
                          {p.promoDiscountPct > 0 && <span className="text-ok-ink"> · -{p.promoDiscountPct}% promo</span>}
                        </span>
                      )}
                      <StockChip p={p} />
                    </p>
                    {p.priceMode === "OPEN" && (
                      <div className="mt-2 flex items-center gap-2">
                        <label className="sr-only" htmlFor={`pr-${l.key}`}>Precio de {p.name}</label>
                        <span className="text-sm text-ink-3" aria-hidden>$</span>
                        <Input id={`pr-${l.key}`} inputMode="decimal" placeholder="Precio" value={l.price} onChange={(e) => updateLine(l.key, { price: e.target.value })} className="tnum h-9 w-32" aria-invalid={r.error === "Ingresá el precio" || undefined} />
                      </div>
                    )}
                    {p.descriptionMode === "OPEN" && (
                      <Input aria-label={`Descripción de ${p.name}`} placeholder="Describí el servicio…" maxLength={200} value={l.description} onChange={(e) => updateLine(l.key, { description: e.target.value })} className="mt-2 h-9" />
                    )}
                    {short && <p className="mt-1 text-[12.5px] text-warn-ink">Hay {formatQty(p.stockMilli, p.unitLabel)}: el stock va a quedar en negativo.</p>}
                    {r.error && r.error !== "Ingresá el precio" && <p role="alert" className="mt-1 text-[12.5px] text-danger-ink">{r.error}</p>}
                  </div>

                  <div className="flex items-center gap-2 sm:justify-end">
                    <div className="flex items-center rounded-full border border-line-strong bg-field p-0.5">
                      <button type="button" aria-label={`Menos ${p.name}`} onClick={() => bump(l, -1)} className="grid size-10 place-items-center rounded-full text-ink-2 transition-[background-color,transform] duration-150 hover:bg-sunken active:scale-90 sm:size-9"><Minus className="size-4" aria-hidden strokeWidth={1.75} /></button>
                      <label className="sr-only" htmlFor={`q-${l.key}`}>Cantidad de {p.name}</label>
                      <input
                        id={`q-${l.key}`}
                        inputMode="decimal"
                        value={l.qty}
                        onChange={(e) => updateLine(l.key, { qty: e.target.value })}
                        onFocus={(e) => e.currentTarget.select()}
                        aria-invalid={!!r.error || undefined}
                        className="tnum h-10 w-12 bg-transparent text-center text-[15px] font-medium outline-none! aria-[invalid=true]:text-danger-ink sm:h-9"
                      />
                      <button type="button" aria-label={`Más ${p.name}`} onClick={() => bump(l, 1)} className="grid size-10 place-items-center rounded-full text-ink-2 transition-[background-color,transform] duration-150 hover:bg-sunken active:scale-90 sm:size-9"><Plus className="size-4" aria-hidden strokeWidth={1.75} /></button>
                    </div>
                    {p.unitMode === "FRACTIONAL" && <span className="w-6 text-[13px] text-ink-3">{p.unitLabel}</span>}
                    <div className="relative">
                      <label className="sr-only" htmlFor={`d-${l.key}`}>Descuento de {p.name} en porcentaje</label>
                      <input id={`d-${l.key}`} inputMode="numeric" placeholder="%" value={l.discount} onChange={(e) => updateLine(l.key, { discount: e.target.value.replace(/[^\d]/g, "").slice(0, 3) })} className="tnum h-11 w-14 rounded-full border border-line-strong bg-field px-2 text-center text-[13px] placeholder:text-ink-3 focus:border-brand-700 focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-brand/25 sm:h-10" />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <p className="tnum min-w-24 text-right text-[16px] font-medium">
                      {r.totalCents > 0 || r.error === null ? formatARS(r.totalCents) : "—"}
                      {r.discountPct > 0 && <span className="block text-[12px] font-normal text-ok-ink">-{r.discountPct}%</span>}
                    </p>
                    <button type="button" aria-label={`Quitar ${p.name}`} onClick={() => remove(l.key)} className="grid size-10 place-items-center rounded-full text-ink-3 transition-[background-color,color,transform] duration-150 hover:bg-danger-soft hover:text-danger-ink active:scale-90"><Trash2 className="size-4" aria-hidden strokeWidth={1.75} /></button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Cobro */}
      <aside ref={panelRef} aria-label={presale ? "Datos de la preventa" : "Cobro"} className="scroll-mt-24 space-y-3 lg:sticky lg:top-24">
        <div className="glass-accent rounded-card p-5 sm:p-6">
          <p className="text-[13px] font-medium text-ink-2">{presale ? "Total de la preventa" : "Total a cobrar"}</p>
          <p className="display-num mt-2 text-[48px] sm:text-[56px]" aria-live="polite"><Figure value={formatARS(total)} mutedClassName="text-ink-2" /></p>
          {(totals.discountCents > 0 || totals.subtotalCents !== totals.baseCents) && (
            <p className="tnum mt-2 text-[13px] text-ink-2">
              Descuento total {formatARS(totals.baseCents - total)} · {String(Math.round(discountPct * 10) / 10).replace(".", ",")}%
            </p>
          )}
        </div>

        <div className="glass space-y-6 rounded-card p-5 sm:p-6">
        <Field label="Cliente" htmlFor="pos-client" hint={client ? undefined : presale ? "Opcional." : "Sin cliente se registra como consumidor final."}>
          <ClientPicker id="pos-client" options={clients} value={client} onChange={(c) => { setClient(c); if (!c?.ownerId) setOnAccount(false); }} />
        </Field>

        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
          <Field label="Vendedor" htmlFor="pos-seller" hint="Cuenta para las comisiones.">
            <Select id="pos-seller" value={sellerId} onChange={(e) => setSellerId(e.target.value)}>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Button variant={discOpen || discount ? "soft" : "secondary"} onClick={() => setDiscOpen((o) => !o)} aria-expanded={discOpen} className="mb-[26px]">
            <Percent className="size-4" aria-hidden strokeWidth={1.75} /> Descuento
          </Button>
        </div>

        {discOpen && (
          <div className="space-y-2 rounded-control bg-sunken p-3.5">
            <div className="flex items-center gap-2.5">
              <Segmented size="sm" label="Tipo de descuento" value={discMode} onChange={(v) => { setDiscMode(v); setDiscValue(""); }} options={[{ value: "PCT", label: "%" }, { value: "AMOUNT", label: "$" }]} />
              <Input aria-label="Descuento global" inputMode="decimal" autoFocus placeholder={discMode === "PCT" ? "Ej: 10" : "Ej: 2.000"} value={discValue} onChange={(e) => setDiscValue(e.target.value)} className="tnum h-9" />
              {discValue && <button type="button" aria-label="Quitar descuento" onClick={() => setDiscValue("")} className="grid size-9 shrink-0 place-items-center rounded-control text-ink-3 hover:bg-line active:scale-90"><X className="size-4" aria-hidden strokeWidth={1.75} /></button>}
            </div>
            <p className={cn("text-[12.5px]", overCap ? "font-medium text-danger-ink" : "text-ink-3")}>
              {overCap ? `El descuento total (${String(Math.round(discountPct * 10) / 10).replace(".", ",")}%) supera el ${maxDiscountPct}% que permite tu rol.` : `Tu rol permite hasta ${maxDiscountPct}% entre renglones y descuento general.`}
            </p>
          </div>
        )}
        {!discOpen && overCap && <p role="alert" className="flex items-start gap-2 text-[13px] text-danger-ink"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden strokeWidth={1.75} /> El descuento total supera el {maxDiscountPct}% que permite tu rol.</p>}

        {presale ? (
          <Field label="Nota" htmlFor="pos-note" hint="Opcional. Ej: lo retira a las 18 h.">
            <Input id="pos-note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        ) : (
          <fieldset className="min-w-0 space-y-3.5">
            <legend className="mb-1 text-[13px] font-medium text-ink-2">Pago</legend>
            {pays.map((p, i) => (
              <div key={p.id} className="space-y-2.5 rounded-[18px] border border-line bg-white/35 p-3">
                <div className="flex items-start justify-between gap-2">
                  <ChoiceChips
                    label={`Medio de pago ${i + 1}`}
                    value={p.method}
                    onChange={(m) => setPays((rows) => rows.map((r) => (r.id === p.id ? { ...r, method: m } : r)))}
                    options={PAYMENT_METHODS.filter((m) => m !== "OTHER").map((m) => ({ value: m, label: PAYMENT_METHOD_LABEL[m] }))}
                  />
                  {pays.length > 1 && (
                    <button type="button" aria-label="Quitar este medio de pago" onClick={() => setPays((rows) => rows.filter((r) => r.id !== p.id))} className="grid size-10 shrink-0 place-items-center rounded-full text-ink-3 transition-[background-color,transform] hover:bg-sunken active:scale-90 sm:size-9"><X className="size-4" aria-hidden strokeWidth={1.75} /></button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-control border border-line-strong bg-field px-3.5 transition-[border-color,box-shadow,background-color] duration-150 hover:border-ink-3/50 focus-within:border-brand-700 focus-within:bg-white focus-within:ring-[3px] focus-within:ring-brand/25">
                    <span className="display-num text-[20px] text-ink-3" aria-hidden>$</span>
                    <input
                      aria-label={`Monto en ${PAYMENT_METHOD_LABEL[p.method]}`}
                      inputMode="decimal"
                      value={p.touched ? p.amount : single && total > 0 ? centsToInput(total) : ""}
                      placeholder="0"
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => setPays((rows) => rows.map((r) => (r.id === p.id ? { ...r, touched: true, amount: e.target.value } : r)))}
                      className="display-num h-full min-w-0 flex-1 bg-transparent text-[24px] outline-none!"
                    />
                  </div>
                  {pays.length > 1 && rest > 0 && <Button variant="ghost" size="sm" onClick={() => fillRest(i)}>Poner el resto</Button>}
                </div>
              </div>
            ))}
            {pays.length < 5 && (
              <Button variant="ghost" size="sm" onClick={addPayRow} className="-ml-2"><Plus className="size-3.5" aria-hidden strokeWidth={1.75} /> Otro medio de pago</Button>
            )}

            <dl className="space-y-1.5 border-t border-line pt-3.5 text-[14px]">
              <div className="flex justify-between"><dt className="text-ink-3">Cobrado</dt><dd className="tnum font-medium">{formatARS(Math.min(paidSum, total))}</dd></div>
              {rest > 0 && <div className="flex items-baseline justify-between"><dt className="font-medium text-ink-2">Resta</dt><dd className="display-num text-[22px] text-danger-ink">{formatARS(rest)}</dd></div>}
              {change > 0 && (
                <div className="flex items-baseline justify-between"><dt className="font-medium text-ink-2">Vuelto</dt><dd className={cn("display-num text-[22px]", changeOk ? "text-ok-ink" : "text-danger-ink")}>{formatARS(change)}</dd></div>
              )}
            </dl>
            {change > 0 && !changeOk && <p role="alert" className="text-[13px] text-danger-ink">Se está cobrando de más y el vuelto solo sale del efectivo. Revisá los montos.</p>}
            {owes && total > 0 && (
              <label className={cn("flex items-start gap-3 rounded-control px-3.5 py-3 text-sm", canLeaveOnAccount ? "cursor-pointer bg-sunken" : "bg-sunken/60 text-ink-3")}>
                <input type="checkbox" className="mt-0.5 size-4 accent-[var(--brand-700)]" checked={onAccount && canLeaveOnAccount} disabled={!canLeaveOnAccount} onChange={(e) => setOnAccount(e.target.checked)} />
                <span>
                  <span className="font-medium text-ink">Dejar {formatARS(rest)} a cuenta</span>
                  <span className="block text-[13px] text-ink-3">{canLeaveOnAccount ? "Queda como deuda del cliente para cobrarle después." : "Elegí un cliente para dejar saldo a cuenta."}</span>
                </span>
              </label>
            )}
            <Field label="Nota" htmlFor="pos-note" hint="Opcional.">
              <Input id="pos-note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </fieldset>
        )}

        <div className="space-y-2 border-t border-line pt-5">
          <Button size="lg" className="w-full" disabled={!ready} loading={pending} onClick={submit}>{confirmLabel}</Button>
          <p className="text-center text-[12.5px] text-ink-3">
            {presale ? "Se cobra después desde Pendientes." : "No es un comprobante fiscal."} <kbd className="rounded border border-line-strong px-1 font-sans text-[11px]">Ctrl</kbd> + <kbd className="rounded border border-line-strong px-1 font-sans text-[11px]">Enter</kbd> confirma.
          </p>
          {preload && <Link href="/panel/ventas?vista=pendientes" className="flex min-h-10 items-center justify-center text-[13px] font-medium text-ink-2 underline underline-offset-4 hover:text-ink">Volver a pendientes</Link>}
        </div>
        </div>
      </aside>

      {/* Barra fija en el celular */}
      {!empty && (
        <div className="glass-strong fixed inset-x-0 bottom-0 z-30 !border-x-0 !border-b-0 px-4 py-3 lg:hidden">
          <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3">
            <div>
              <p className="text-[12px] font-medium text-ink-2">{lines.length} {lines.length === 1 ? "renglón" : "renglones"}</p>
              <p className="display-num text-[28px] leading-none"><Figure value={formatARS(total)} /></p>
            </div>
            <Button size="lg" onClick={() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>{presale ? "Cerrar preventa" : "Cobrar"}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
