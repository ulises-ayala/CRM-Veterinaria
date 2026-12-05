/* Datos de demo de catálogo, ventas, compras y stock (Fase 11). Idempotente: cada bloque se saltea si ya existe
 * (productos por nombre; proveedores por nombre; compras, ventas y comandas solo si la clínica todavía no tiene).
 * Se arma con los mismos servicios que usa la app, así que el stock, el kardex y los Cobros quedan coherentes.
 * Lo usa el seed (base nueva) y sirve para actualizar una base ya sembrada. */
import type { PrismaClient } from "@prisma/client";
import { zonedInstant, parseDateInput, toDateInput, addDays, todayDate } from "../src/lib/dates";
import { createCategory, createProduct } from "../src/server/services/catalog";
import { createSupplier } from "../src/server/services/suppliers";
import { createPurchase } from "../src/server/services/purchases";
import { completeSale, saveOpenSale, upsertEventOrder, voidSale } from "../src/server/services/sales";

interface Spec {
  name: string;
  cat: string;
  /** Índice en SUPPLIERS (o -1: sin proveedor). */
  sup: number;
  /** Precio y costo en pesos. */
  price: number;
  cost?: number;
  /** Stock inicial (en la unidad del producto). */
  stock?: number;
  min?: number;
  max?: number;
  promo?: number;
  kg?: boolean;
  /** Categoría de cobro (si no, la de su rubro). */
  pay?: string;
}

const SUPPLIERS = [
  { name: "Distribuidora Pampa Pet", taxId: "30-71234567-8", contact: "Julián Mansilla", phone: "+54 11 4639-2200", email: "pedidos@pampapet.com.ar", address: "Ruta 3 km 22, González Catán", notes: "Reparte martes y viernes. Pago a 15 días." },
  { name: "Laboratorios Vet Sur", taxId: "30-68451209-3", contact: "Dra. Paula Etchegoyen", phone: "+54 11 4300-9187", email: "ventas@vetsur.com.ar", address: "Av. Vélez Sarsfield 1650, CABA", notes: null },
  { name: "Mayorista Accesorios del Plata", taxId: "30-70998123-5", contact: "Nicolás Barrios", phone: "+54 11 5263-7741", email: null, address: "Warnes 880, CABA", notes: "Mínimo de compra $ 150.000." },
  { name: "Droguería Cuyo Vet", taxId: "30-55120987-1", contact: "Marcela Ortiz", phone: "+54 261 428-3390", email: "marcela@cuyovet.com", address: "San Juan 540, Mendoza", notes: "Envío por transporte, llega en 72 hs." },
  { name: "Higiene Animal SRL", taxId: "30-71660412-6", contact: null, phone: "+54 11 4714-5532", email: null, address: null, notes: null },
];

const CATEGORIES = ["Alimento balanceado", "Alimento húmedo y granel", "Snacks", "Higiene", "Accesorios", "Antiparasitarios", "Medicamentos", "Consultas y vacunas", "Cirugías y estudios", "Peluquería", "Varios"];

/** Rubro → categoría de cobro por defecto. */
const PAY_BY_CAT: Record<string, string> = {
  "Alimento balanceado": "PETSHOP",
  "Alimento húmedo y granel": "PETSHOP",
  Snacks: "PETSHOP",
  Higiene: "PETSHOP",
  Accesorios: "PETSHOP",
  Antiparasitarios: "MEDICATION",
  Medicamentos: "MEDICATION",
  "Consultas y vacunas": "CONSULTATION",
  "Cirugías y estudios": "SURGERY",
  Peluquería: "GROOMING",
  Varios: "CONSULTATION",
};

const PRODUCTS: Spec[] = [
  // Alimento balanceado (Pampa Pet)
  { name: "Royal Canin Mini Adulto 3 kg", cat: "Alimento balanceado", sup: 0, price: 38900, cost: 29500, stock: 8, min: 3, max: 16 },
  { name: "Royal Canin Medium Adulto 15 kg", cat: "Alimento balanceado", sup: 0, price: 112000, cost: 86000, stock: 4, min: 3, max: 10 },
  { name: "Royal Canin Maxi Adulto 15 kg", cat: "Alimento balanceado", sup: 0, price: 118500, cost: 91000, stock: 2, min: 3, max: 8 },
  { name: "Pro Plan Cachorro 15 kg", cat: "Alimento balanceado", sup: 0, price: 104000, cost: 79500, stock: 5, min: 2, max: 8 },
  { name: "Pro Plan Gato Adulto 7,5 kg", cat: "Alimento balanceado", sup: 0, price: 74800, cost: 57000, stock: 6, min: 2, max: 10 },
  { name: "Eukanuba Adulto Razas Medianas 15 kg", cat: "Alimento balanceado", sup: 0, price: 98500, cost: 74500, stock: 3, min: 2 },
  { name: "Old Prince Adulto 20 kg", cat: "Alimento balanceado", sup: 0, price: 69900, cost: 52000, stock: 7, min: 3, promo: 10 },
  { name: "Dog Chow Adultos 21 kg", cat: "Alimento balanceado", sup: 0, price: 58900, cost: 44000, stock: 0, min: 2 },
  { name: "Whiskas Adulto Carne 10 kg", cat: "Alimento balanceado", sup: 0, price: 41500, cost: 31000, stock: 9, min: 3 },
  { name: "Cat Chow Esterilizados 8 kg", cat: "Alimento balanceado", sup: 0, price: 46800, cost: 35500, stock: 1, min: 2 },
  // Húmedo y granel
  { name: "Alimento a granel perro adulto (por kg)", cat: "Alimento húmedo y granel", sup: 0, price: 3200, cost: 2100, stock: 40, min: 10, kg: true },
  { name: "Alimento a granel gato (por kg)", cat: "Alimento húmedo y granel", sup: 0, price: 3900, cost: 2600, stock: 18.5, min: 10, kg: true },
  { name: "Pedigree lata adulto 330 g", cat: "Alimento húmedo y granel", sup: 0, price: 3100, cost: 2100, stock: 24, min: 12 },
  { name: "Whiskas sobre carne 85 g", cat: "Alimento húmedo y granel", sup: 0, price: 1350, cost: 900, stock: 48, min: 20 },
  // Snacks
  { name: "Dentastix snack dental x7", cat: "Snacks", sup: 0, price: 8900, cost: 6200, stock: 12, min: 4 },
  { name: "Huesito de cuero 12 cm", cat: "Snacks", sup: 0, price: 2800, cost: 1700, stock: 30, min: 10 },
  { name: "Galletitas Biscrok 1 kg", cat: "Snacks", sup: 0, price: 7400, cost: 5100, stock: 6, min: 3 },
  { name: "Dreamies snack gato 60 g", cat: "Snacks", sup: 0, price: 3600, cost: 2400, stock: 15, min: 5 },
  // Higiene (Higiene Animal)
  { name: "Shampoo antipulgas 250 ml", cat: "Higiene", sup: 4, price: 9800, cost: 6400, stock: 10, min: 4 },
  { name: "Shampoo hipoalergénico 250 ml", cat: "Higiene", sup: 4, price: 11500, cost: 7600, stock: 6, min: 3 },
  { name: "Arena sanitaria 4 kg", cat: "Higiene", sup: 4, price: 6900, cost: 4600, stock: 20, min: 8 },
  { name: "Arena de sílice para gatos 3,8 kg", cat: "Higiene", sup: 4, price: 12400, cost: 8800, stock: 4, min: 6 },
  { name: "Toallitas húmedas x50", cat: "Higiene", sup: 4, price: 5600, cost: 3600, stock: 11, min: 4 },
  { name: "Kit cepillo dental y pasta", cat: "Higiene", sup: 4, price: 8200, cost: 5300, stock: 5, min: 3 },
  { name: "Limpiaoídos 60 ml", cat: "Higiene", sup: 4, price: 7300, cost: 4700, stock: 8, min: 3 },
  { name: "Bolsitas higiénicas x60", cat: "Higiene", sup: 4, price: 3400, cost: 2000, stock: 25, min: 10 },
  // Accesorios (Accesorios del Plata)
  { name: "Collar nylon talle M", cat: "Accesorios", sup: 2, price: 6500, cost: 3900, stock: 12, min: 4 },
  { name: "Collar antipulgas perro", cat: "Accesorios", sup: 2, price: 14800, cost: 9900, stock: 7, min: 3 },
  { name: "Correa extensible 5 m", cat: "Accesorios", sup: 2, price: 17900, cost: 11800, stock: 4, min: 2 },
  { name: "Pretal talle M", cat: "Accesorios", sup: 2, price: 12600, cost: 8100, stock: 5, min: 2 },
  { name: "Plato de acero inoxidable 20 cm", cat: "Accesorios", sup: 2, price: 6200, cost: 3800, stock: 9, min: 3 },
  { name: "Rascador torre para gatos", cat: "Accesorios", sup: 2, price: 38500, cost: 26000, stock: 2, min: 1 },
  { name: "Transportadora N°3", cat: "Accesorios", sup: 2, price: 41900, cost: 29500, stock: 3, min: 1 },
  { name: "Cama redonda talle M", cat: "Accesorios", sup: 2, price: 28900, cost: 19200, stock: 3, min: 2 },
  { name: "Pelota de goma", cat: "Accesorios", sup: 2, price: 2900, cost: 1500, stock: 20, min: 6 },
  { name: "Juguete soga", cat: "Accesorios", sup: 2, price: 3800, cost: 2100, stock: 14, min: 5 },
  { name: "Chapita identificatoria grabada", cat: "Accesorios", sup: 2, price: 3500, cost: 1200, stock: 30, min: 10 },
  // Antiparasitarios (Vet Sur)
  { name: "Pipeta antipulgas perro 10 a 20 kg", cat: "Antiparasitarios", sup: 1, price: 13900, cost: 9300, stock: 12, min: 5 },
  { name: "Pipeta antipulgas perro 20 a 40 kg", cat: "Antiparasitarios", sup: 1, price: 15600, cost: 10500, stock: 2, min: 4 },
  { name: "Pipeta antipulgas gato", cat: "Antiparasitarios", sup: 1, price: 11200, cost: 7400, stock: 9, min: 4 },
  { name: "Comprimido antipulgas masticable", cat: "Antiparasitarios", sup: 1, price: 18500, cost: 12600, stock: 10, min: 4 },
  { name: "Desparasitante comprimido (cada 10 kg)", cat: "Antiparasitarios", sup: 1, price: 3900, cost: 2200, stock: 40, min: 15 },
  // Medicamentos (Cuyo Vet)
  { name: "Meloxicam 1,5 mg/ml 10 ml", cat: "Medicamentos", sup: 3, price: 9400, cost: 5900, stock: 6, min: 2 },
  { name: "Amoxicilina con clavulánico 250 mg x10", cat: "Medicamentos", sup: 3, price: 12600, cost: 8100, stock: 8, min: 3 },
  { name: "Omeprazol 20 mg x14", cat: "Medicamentos", sup: 3, price: 6200, cost: 3800, stock: 5, min: 2 },
  { name: "Gotas oftálmicas 10 ml", cat: "Medicamentos", sup: 3, price: 8800, cost: 5600, stock: 4, min: 2 },
  { name: "Suero fisiológico 500 ml", cat: "Medicamentos", sup: 3, price: 3600, cost: 2100, stock: 15, min: 5 },
  { name: "Suplemento articular x30", cat: "Medicamentos", sup: 3, price: 24900, cost: 16800, stock: 3, min: 2 },
  { name: "Probiótico en pasta 15 g", cat: "Medicamentos", sup: 3, price: 9900, cost: 6400, stock: 5, min: 2 },
  // Servicios
  { name: "Consulta general", cat: "Consultas y vacunas", sup: -1, price: 18000, pay: "CONSULTATION" },
  { name: "Consulta de urgencia", cat: "Consultas y vacunas", sup: -1, price: 32000, pay: "CONSULTATION" },
  { name: "Control post operatorio", cat: "Consultas y vacunas", sup: -1, price: 8000, pay: "CONSULTATION" },
  { name: "Vacuna antirrábica", cat: "Consultas y vacunas", sup: -1, price: 9500, pay: "VACCINATION" },
  { name: "Vacuna séxtuple o quíntuple", cat: "Consultas y vacunas", sup: -1, price: 14500, pay: "VACCINATION" },
  { name: "Vacuna triple felina", cat: "Consultas y vacunas", sup: -1, price: 13000, pay: "VACCINATION" },
  { name: "Aplicación de desparasitante", cat: "Consultas y vacunas", sup: -1, price: 4500, pay: "MEDICATION" },
  { name: "Castración canina hasta 15 kg", cat: "Cirugías y estudios", sup: -1, price: 95000, pay: "SURGERY" },
  { name: "Castración felina", cat: "Cirugías y estudios", sup: -1, price: 70000, pay: "SURGERY" },
  { name: "Ecografía abdominal", cat: "Cirugías y estudios", sup: -1, price: 38000, pay: "LAB" },
  { name: "Análisis de sangre completo", cat: "Cirugías y estudios", sup: -1, price: 28000, pay: "LAB" },
  { name: "Baño y corte raza pequeña", cat: "Peluquería", sup: -1, price: 14000, pay: "GROOMING" },
  { name: "Baño y corte raza grande", cat: "Peluquería", sup: -1, price: 22000, pay: "GROOMING" },
  { name: "Corte de uñas", cat: "Peluquería", sup: -1, price: 3500, pay: "GROOMING" },
];

const cents = (pesos: number) => Math.round(pesos * 100);
const milli = (n: number) => Math.round(n * 1000);

export async function applyCatalogDemo(db: PrismaClient, clinicId: string, opts: { adminId?: string | null; vetId?: string | null; receptionId?: string | null } = {}) {
  const tz = (await db.clinic.findUnique({ where: { id: clinicId }, select: { timezone: true } }))?.timezone ?? "America/Argentina/Buenos_Aires";
  const log = { suppliers: 0, products: 0, purchases: 0, sales: 0, orders: 0, presales: 0 };

  // Rubros
  const catId = new Map<string, string>();
  for (const name of CATEGORIES) {
    const found = await db.productCategory.findFirst({ where: { clinicId, name } });
    catId.set(name, found ? found.id : (await createCategory(db, clinicId, name)).id);
  }

  // Proveedores
  const supId: string[] = [];
  for (const s of SUPPLIERS) {
    const found = await db.supplier.findFirst({ where: { clinicId, name: s.name } });
    if (found) supId.push(found.id);
    else {
      supId.push((await createSupplier(db, { clinicId, ...s })).id);
      log.suppliers++;
    }
  }

  // Catálogo (por nombre). Los códigos de barras son EAN de ejemplo, estables.
  const prod = new Map<string, string>();
  let n = 0;
  for (const spec of PRODUCTS) {
    n++;
    const found = await db.product.findFirst({ where: { clinicId, name: spec.name } });
    if (found) {
      prod.set(spec.name, found.id);
      continue;
    }
    const service = spec.sup === -1;
    const p = await createProduct(db, {
      clinicId,
      kind: service ? "SERVICE" : "PRODUCT",
      name: spec.name,
      barcode: service ? null : `77900${String(n).padStart(8, "0")}`,
      categoryId: catId.get(spec.cat) ?? null,
      supplierId: service ? null : supId[spec.sup],
      priceCents: cents(spec.price),
      costCents: spec.cost ? cents(spec.cost) : 0,
      promoDiscountPct: spec.promo ?? 0,
      unitMode: spec.kg ? "FRACTIONAL" : "UNIT",
      unitLabel: spec.kg ? "kg" : "u",
      trackStock: !service,
      minStockMilli: spec.min ? milli(spec.min) : 0,
      maxStockMilli: spec.max ? milli(spec.max) : null,
      paymentCategory: spec.pay ?? PAY_BY_CAT[spec.cat],
      initialStockMilli: service ? 0 : milli(spec.stock ?? 0),
      createdById: opts.adminId ?? null,
    });
    prod.set(spec.name, p.id);
    log.products++;
  }
  // Servicio de precio y descripción abiertos (hoy la clínica lo usa para "Varios").
  if (!(await db.product.findFirst({ where: { clinicId, name: "Varios (precio abierto)" } }))) {
    const p = await createProduct(db, {
      clinicId,
      kind: "SERVICE",
      name: "Varios (precio abierto)",
      description: "Para cobrar algo que no está en el catálogo: se escribe el detalle y el precio al vender.",
      categoryId: catId.get("Varios") ?? null,
      priceCents: 0,
      priceMode: "OPEN",
      descriptionMode: "OPEN",
      paymentCategory: "CONSULTATION",
    });
    prod.set("Varios (precio abierto)", p.id);
    log.products++;
  }
  const id = (name: string) => {
    const v = prod.get(name);
    if (!v) throw new Error(`Producto de demo no encontrado: ${name}`);
    return v;
  };

  const admin = opts.adminId ?? null;
  const reception = opts.receptionId ?? admin;
  const vet = opts.vetId ?? admin;

  // ───────── Compras (solo si todavía no hay) ─────────
  if ((await db.purchase.count({ where: { clinicId } })) === 0) {
    const day = (offset: number) => parseDateInput(toDateInput(addDays(todayDate(tz), offset)))!;
    const buy = async (supplier: number, offset: number, hour: number, input: Omit<Parameters<typeof createPurchase>[1], "clinicId" | "supplierId" | "invoiceDate" | "at" | "createdById">) => {
      await createPurchase(db, { clinicId, supplierId: supId[supplier], invoiceDate: day(offset), at: zonedInstant(offset, hour, 15, tz), createdById: admin, ...input });
      log.purchases++;
    };
    // Alimentos con bonificación prorrateada en el costo; se paga la mitad por transferencia.
    await buy(0, -12, 10, {
      invoiceNumber: "A-0012-00004418",
      items: [
        { productId: id("Royal Canin Medium Adulto 15 kg"), qtyMilli: milli(6), unitCostCents: cents(88500), newPriceCents: cents(114500) },
        { productId: id("Pro Plan Gato Adulto 7,5 kg"), qtyMilli: milli(4), unitCostCents: cents(58200) },
        { productId: id("Whiskas Adulto Carne 10 kg"), qtyMilli: milli(6), unitCostCents: cents(31800) },
        { productId: id("Pedigree lata adulto 330 g"), qtyMilli: milli(24), unitCostCents: cents(2150) },
        { productId: id("Alimento a granel perro adulto (por kg)"), qtyMilli: milli(25), unitCostCents: cents(2150) },
      ],
      totalCents: cents(1_007_000),
      applyBonus: true,
      paidCents: cents(500_000),
      paymentMethod: "TRANSFER",
      note: "Bonificación por pronto pago acordada con Julián.",
    });
    // Antiparasitarios con precios actualizados; pagada en efectivo.
    await buy(1, -6, 11, {
      invoiceNumber: "B-0003-00001207",
      items: [
        { productId: id("Pipeta antipulgas gato"), qtyMilli: milli(6), unitCostCents: cents(7800), newPriceCents: cents(11800) },
        { productId: id("Pipeta antipulgas perro 10 a 20 kg"), qtyMilli: milli(8), unitCostCents: cents(9700), newPriceCents: cents(14500) },
        { productId: id("Comprimido antipulgas masticable"), qtyMilli: milli(6), unitCostCents: cents(13100) },
      ],
      paidCents: cents(203_000),
      paymentMethod: "CASH",
    });
    // Medicamentos: queda a deber (cuenta corriente con el proveedor).
    await buy(3, -2, 16, {
      invoiceNumber: "A-0004-00009931",
      items: [
        { productId: id("Meloxicam 1,5 mg/ml 10 ml"), qtyMilli: milli(4), unitCostCents: cents(6100) },
        { productId: id("Amoxicilina con clavulánico 250 mg x10"), qtyMilli: milli(6), unitCostCents: cents(8300) },
        { productId: id("Suero fisiológico 500 ml"), qtyMilli: milli(10), unitCostCents: cents(2200) },
      ],
      paidCents: 0,
    });
  }

  // ───────── Ventas completadas (solo si todavía no hay ventas) ─────────
  const pets = await db.pet.findMany({ where: { clinicId, deceased: false }, include: { owners: { orderBy: { isPrimary: "desc" }, take: 1 } }, orderBy: { name: "asc" }, take: 12 });
  const client = (i: number) => {
    const p = pets[i % Math.max(pets.length, 1)];
    return p ? { petId: p.id, ownerId: p.owners[0]?.ownerId ?? null } : { petId: null, ownerId: null };
  };
  if ((await db.sale.count({ where: { clinicId } })) === 0) {
    const line = (name: string, qty = 1, extra: { discountPct?: number; unitPriceCents?: number; description?: string } = {}) => ({ productId: id(name), qtyMilli: milli(qty), ...extra });
    const sell = async (offset: number, hour: number, minute: number, who: "admin" | "reception" | "vet", cl: { petId: string | null; ownerId: string | null }, lines: ReturnType<typeof line>[], payments: { method: string; amountCents: number }[], extra: { discount?: { mode: "PCT"; value: number }; note?: string } = {}) => {
      const sellerId = who === "admin" ? admin : who === "vet" ? vet : reception;
      const sale = await completeSale(db, { clinicId, ...cl, sellerId, createdById: sellerId, lines, payments, discount: extra.discount ?? null, note: extra.note ?? null, maxDiscountPct: 100, at: zonedInstant(offset, hour, minute, tz) });
      log.sales++;
      return sale;
    };
    // Hace una semana y media: mostrador clásico
    await sell(-10, 10, 20, "reception", { petId: null, ownerId: null }, [line("Arena sanitaria 4 kg", 2), line("Huesito de cuero 12 cm", 3)], [{ method: "CASH", amountCents: cents(22200) }]);
    await sell(-9, 12, 5, "reception", client(0), [line("Royal Canin Mini Adulto 3 kg"), line("Dentastix snack dental x7")], [{ method: "DEBIT", amountCents: cents(47800) }]);
    await sell(-8, 17, 40, "admin", client(1), [line("Consulta general"), line("Vacuna antirrábica"), line("Pipeta antipulgas perro 10 a 20 kg")], [{ method: "TRANSFER", amountCents: cents(41400) }]);
    // Venta fraccionada de granel + pago combinado efectivo / mercado pago
    await sell(-7, 11, 10, "reception", { petId: null, ownerId: null }, [line("Alimento a granel perro adulto (por kg)", 2.5), line("Bolsitas higiénicas x60")], [{ method: "CASH", amountCents: cents(5000) }, { method: "MERCADOPAGO", amountCents: cents(6400) }]);
    // Con descuento global del 10%
    await sell(-6, 18, 25, "admin", client(2), [line("Rascador torre para gatos"), line("Dreamies snack gato 60 g", 2)], [{ method: "CREDIT", amountCents: cents(41130) }], { discount: { mode: "PCT", value: 10 }, note: "Descuento por cliente frecuente." });
    // A cuenta: se lleva el alimento y deja una seña
    await sell(-5, 9, 50, "reception", client(3), [line("Pro Plan Cachorro 15 kg"), line("Collar nylon talle M")], [{ method: "CASH", amountCents: cents(60000) }], { note: "Deja seña; paga el resto el sábado." });
    await sell(-4, 15, 30, "vet", client(4), [line("Consulta general"), line("Meloxicam 1,5 mg/ml 10 ml"), line("Aplicación de desparasitante")], [{ method: "TRANSFER", amountCents: cents(31900) }]);
    // Servicio de precio abierto
    await sell(-3, 13, 0, "admin", client(5), [line("Varios (precio abierto)", 1, { unitPriceCents: cents(6500), description: "Certificado de salud para viaje" }), line("Corte de uñas")], [{ method: "CASH", amountCents: cents(10000) }]);
    await sell(-2, 11, 45, "reception", client(6), [line("Whiskas Adulto Carne 10 kg"), line("Arena sanitaria 4 kg"), line("Plato de acero inoxidable 20 cm")], [{ method: "DEBIT", amountCents: cents(54600) }]);
    // Una venta anulada (se devolvió el stock y se borraron sus cobros)
    const wrong = await sell(-1, 10, 15, "reception", client(7), [line("Cama redonda talle M")], [{ method: "CASH", amountCents: cents(28900) }]);
    await voidSale(db, { clinicId, saleId: wrong.id, voidedById: admin, reason: "El cliente se arrepintió: la devolvió sin usar.", at: zonedInstant(-1, 11, 5, tz) });
    await sell(0, 9, 30, "reception", client(8), [line("Shampoo antipulgas 250 ml"), line("Baño y corte raza pequeña")], [{ method: "MERCADOPAGO", amountCents: cents(23800) }]);
  }

  // ───────── Comandas de la historia clínica y una preventa (si no hay pendientes) ─────────
  if ((await db.sale.count({ where: { clinicId, status: "OPEN" } })) === 0) {
    const events = await db.event.findMany({
      where: { clinicId, sales: { none: {} }, pet: { deceased: false } },
      orderBy: { date: "desc" },
      take: 2,
      include: { pet: { include: { owners: { orderBy: { isPrimary: "desc" }, take: 1 } } } },
    });
    const orders = [
      [{ productId: id("Consulta general"), qtyMilli: 1000 }, { productId: id("Vacuna séxtuple o quíntuple"), qtyMilli: 1000 }],
      [{ productId: id("Consulta general"), qtyMilli: 1000 }, { productId: id("Pipeta antipulgas gato"), qtyMilli: 1000 }, { productId: id("Probiótico en pasta 15 g"), qtyMilli: 1000 }],
    ];
    for (const [i, ev] of events.entries()) {
      await upsertEventOrder(db, { clinicId, eventId: ev.id, createdById: vet, sellerId: vet, lines: orders[i], maxDiscountPct: 100 });
      log.orders++;
    }
    const c = client(9);
    await saveOpenSale(db, {
      clinicId,
      ...c,
      source: "PRESALE",
      sellerId: reception,
      createdById: reception,
      lines: [{ productId: id("Royal Canin Medium Adulto 15 kg"), qtyMilli: 2000 }, { productId: id("Arena de sílice para gatos 3,8 kg"), qtyMilli: 1000 }],
      note: "Pidió por WhatsApp. Retira mañana a la mañana.",
      maxDiscountPct: 100,
    });
    log.presales++;
  }

  await backdateInitialStock(db, clinicId);
  return log;
}

/**
 * Las ventas y compras demo tienen fechas pasadas, pero el stock inicial se registra "ahora".
 * Para que el kardex se lea en orden, el stock inicial va un día antes del primer movimiento real.
 * Idempotente: solo toca movimientos INITIAL que quedaron después de ese primer movimiento.
 */
export async function backdateInitialStock(db: PrismaClient, clinicId: string) {
  const first = await db.stockMovement.findFirst({
    where: { clinicId, type: { not: "INITIAL" } },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });
  if (!first) return 0;
  const before = new Date(first.createdAt.getTime() - 24 * 60 * 60 * 1000);
  const res = await db.stockMovement.updateMany({
    where: { clinicId, type: "INITIAL", createdAt: { gt: before } },
    data: { createdAt: before },
  });
  return res.count;
}
