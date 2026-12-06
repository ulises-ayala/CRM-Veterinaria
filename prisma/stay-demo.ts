/* Datos de demo de internación y guardería (Fase 14). Idempotente: si la clínica ya tiene estadías no vuelve a cargarlas;
 * las jaulas y las tarifas diarias se crean solo si faltan (por nombre).
 * - Jaulas: internación, aislamiento y guardería.
 * - 3 internaciones en curso con varios días de evolución, signos vitales, indicaciones con dosis dadas y atrasadas y cargos.
 * - 2 estadías de guardería: una en curso y una reservada para la semana que viene.
 * - 2 estadías con alta (una internación con saldo en cuenta y una guardería cobrada) con su informe y evento en la historia.
 * Todo relativo a ahora. Usa los mismos servicios que la app, así que respeta todas sus reglas. */
import type { PrismaClient } from "@prisma/client";
import { addDays, todayDate, zonedInstant } from "../src/lib/dates";
import { createProduct } from "../src/server/services/catalog";
import { addStayCharge, addStayEntry, addStayOrder, admitStay, dischargeStay, resolveDose } from "../src/server/services/stays";
import { scheduleTimes } from "../src/lib/stays";

const H = 3_600_000;
const MIN = 60_000;

const KENNELS = [
  ["Jaula 1", "HOSPITAL", "M"],
  ["Jaula 2", "HOSPITAL", "M"],
  ["Jaula 3", "HOSPITAL", "L"],
  ["Jaula 4", "HOSPITAL", "S"],
  ["Aislamiento 1", "ISOLATION", "M"],
  ["Box 1", "BOARDING", "S"],
  ["Box 2", "BOARDING", "M"],
  ["Box 3", "BOARDING", "M"],
  ["Box 4", "BOARDING", "L"],
  ["Box 5", "BOARDING", "L"],
  ["Box 6", "BOARDING", "S"],
] as const;

interface OrderSpec {
  drug: string;
  dose: string;
  route: string;
  everyHours: number;
  /** Hace cuántos minutos fue la dosis más reciente (negativo: falta ese tiempo). */
  lastAgoMin: number;
  /** Deja sin dar la dosis más reciente (queda atrasada). */
  leaveLast?: boolean;
  product?: string;
  charge?: boolean;
  notes?: string;
}

interface VitalsSpec {
  temp: [number, number];
  hr: [number, number];
  rr: [number, number];
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export async function applyStayDemo(db: PrismaClient, clinicId: string, opts: { adminId?: string | null; vetId?: string | null; receptionId?: string | null } = {}) {
  const clinic = await db.clinic.findUniqueOrThrow({ where: { id: clinicId } });
  const tz = clinic.timezone;
  const log = { kennels: 0, rates: 0, stays: 0 };
  const staff = await db.staffUser.findMany({ where: { clinicId }, select: { id: true, role: true } });
  const admin = opts.adminId ?? staff.find((s) => s.role === "ADMIN")?.id ?? null;
  const vet = opts.vetId ?? staff.find((s) => s.role === "VET")?.id ?? admin;
  const reception = opts.receptionId ?? staff.find((s) => s.role === "RECEPTION")?.id ?? admin;
  if (!admin || !vet || !reception) return log;

  // Jaulas
  for (const [i, [name, area, size]] of KENNELS.entries()) {
    if (await db.kennel.findFirst({ where: { clinicId, name } })) continue;
    await db.kennel.create({ data: { clinicId, name, area, size, sortOrder: i } });
    log.kennels++;
  }
  const kennel = async (name: string) => (await db.kennel.findFirstOrThrow({ where: { clinicId, name } })).id;

  // Tarifas diarias (servicios de precio fijo del catálogo)
  const rateOf = async (name: string, priceCents: number) => {
    const found = await db.product.findFirst({ where: { clinicId, name } });
    if (found) return found.id;
    log.rates++;
    return (await createProduct(db, { clinicId, kind: "SERVICE", name, priceCents, paymentCategory: "CONSULTATION", trackStock: false, createdById: admin })).id;
  };
  const rateHosp = await rateOf("Internación diaria", 2_800_000);
  const rateBoard = await rateOf("Guardería diaria", 900_000);

  if ((await db.stay.count({ where: { clinicId } })) > 0) return log;

  const now = new Date();
  const pet = async (name: string) => db.pet.findFirst({ where: { clinicId, name, deceased: false } });
  const product = async (name: string) => (await db.product.findFirst({ where: { clinicId, name } }))?.id ?? null;

  /** Evolución cada `everyH` horas desde el ingreso hasta ahora, con signos vitales que van de `from` a `to`. */
  async function evolution(stayId: string, admittedAt: Date, v: VitalsSpec, everyH: number, texts: Record<number, string>, extra: { pain?: number; appetite?: string; weight?: number } = {}) {
    const span = now.getTime() - admittedAt.getTime() - 25 * MIN;
    const n = Math.max(1, Math.floor(span / (everyH * H)));
    for (let k = 0; k <= n; k++) {
      const t = n === 0 ? 1 : k / n;
      const at = new Date(admittedAt.getTime() + 20 * MIN + k * everyH * H);
      if (at.getTime() > now.getTime() - 15 * MIN) break;
      const wobble = ((k * 37) % 7) / 10 - 0.3;
      await addStayEntry(db, {
        clinicId,
        stayId,
        authorId: vet!,
        kind: "VITALS",
        at,
        now: at,
        temperatureC: Math.round((lerp(v.temp[0], v.temp[1], t) + wobble * 0.3) * 10) / 10,
        heartRate: Math.round(lerp(v.hr[0], v.hr[1], t) + wobble * 6),
        respRate: Math.round(lerp(v.rr[0], v.rr[1], t) + wobble * 2),
        painScore: extra.pain != null ? Math.max(0, Math.round(lerp(extra.pain, Math.max(0, extra.pain - 2), t))) : null,
        mucous: t < 0.4 ? "PALE" : "PINK",
        hydration: t < 0.3 ? "MODERATE" : t < 0.7 ? "MILD" : "NORMAL",
        appetite: extra.appetite ?? (t < 0.5 ? "REDUCED" : "NORMAL"),
        weightKg: k === 0 ? extra.weight : null,
        text: texts[k] ?? null,
        // Las notas con texto son las que el equipo le cuenta al dueño; los números solos quedan internos.
        visibleToOwner: !!texts[k],
      });
    }
  }

  /** Indicación con dosis dadas en horario, dejando la última sin dar si corresponde. */
  async function orders(stayId: string, admittedAt: Date, specs: OrderSpec[]) {
    for (const o of specs) {
      const step = o.everyHours * H;
      const lastAt = now.getTime() - o.lastAgoMin * MIN;
      const n = Math.max(0, Math.floor((lastAt - admittedAt.getTime() - H) / step));
      const startsAt = new Date(lastAt - n * step);
      const order = await addStayOrder(db, { clinicId, stayId, drug: o.drug, dose: o.dose, route: o.route, everyHours: o.everyHours, startsAt, productId: o.product ? await product(o.product) : null, notes: o.notes ?? null, createdById: vet, now: admittedAt });
      const times = scheduleTimes({ startsAt, everyHours: o.everyHours, from: startsAt, to: new Date(lastAt + MIN) });
      for (const [i, at] of times.entries()) {
        const isLast = i === times.length - 1;
        if (isLast && o.leaveLast) continue;
        const given = new Date(Math.min(at.getTime() + 8 * MIN, now.getTime()));
        await resolveDose(db, { clinicId, stayId, orderId: order.id, scheduledFor: at, actorId: i % 3 === 2 ? admin! : vet!, charge: !!o.charge && !!order.productId && i % 2 === 0, maxDiscountPct: 0, now: given });
      }
    }
  }

  // ───────── Internaciones en curso ─────────
  const thor = await pet("Thor");
  if (thor) {
    const at = new Date(now.getTime() - (62 * H + 12 * MIN));
    const stay = await admitStay(db, { clinicId, petId: thor.id, kind: "HOSPITALIZATION", kennelId: await kennel("Aislamiento 1"), admittedAt: at, expectedDischargeAt: addDays(zonedInstant(0, 12, 0, tz), 2), reason: "Gastroenteritis hemorrágica con deshidratación", diagnosis: "Parvovirosis (test rápido positivo)", responsibleId: vet, dailyRateProductId: rateHosp, createdById: vet, now: at });
    await evolution(stay.id, at, { temp: [40.1, 38.6], hr: [150, 104], rr: [42, 26] }, 6, { 0: "Ingresa decaído, vómitos y diarrea con sangre desde ayer. Se colocó vía y se inició fluidoterapia.", 4: "Ya no vomita. Tomó agua sola. Diarrea más espesa.", 9: "Come pollo hervido con ganas. Pasea y orina bien. Sigue en observación." }, { pain: 3, weight: 37.2, appetite: "NONE" });
    await orders(stay.id, at, [
      { drug: "Ringer lactato", dose: "60 ml/h", route: "IV", everyHours: 24, lastAgoMin: 6 * 60, product: "Suero fisiológico 500 ml", charge: true, notes: "Bomba de infusión" },
      { drug: "Ondansetrón", dose: "4 mg", route: "IV", everyHours: 8, lastAgoMin: 55, leaveLast: true },
      { drug: "Metronidazol", dose: "250 mg", route: "ORAL", everyHours: 12, lastAgoMin: -150, notes: "Con comida" },
      { drug: "Amoxicilina con clavulánico", dose: "500 mg", route: "ORAL", everyHours: 12, lastAgoMin: 18, product: "Amoxicilina con clavulánico 250 mg x10" },
    ]);
    for (const [name, qty] of [["Suero fisiológico 500 ml", 4000], ["Probiótico en pasta 15 g", 1000]] as const) {
      const id = await product(name);
      if (id) await addStayCharge(db, { clinicId, stayId: stay.id, productId: id, qtyMilli: qty, actorId: vet, maxDiscountPct: 0 });
    }
    log.stays++;
  }

  const mora = await pet("Mora");
  if (mora) {
    const at = new Date(now.getTime() - (30 * H + 20 * MIN));
    const stay = await admitStay(db, { clinicId, petId: mora.id, kind: "HOSPITALIZATION", kennelId: await kennel("Jaula 2"), admittedAt: at, expectedDischargeAt: addDays(zonedInstant(0, 12, 0, tz), 3), reason: "Obstrucción uretral, gato macho", diagnosis: "Cistitis idiopática felina", responsibleId: admin, dailyRateProductId: rateHosp, createdById: admin, now: at });
    await evolution(stay.id, at, { temp: [38.4, 39.8], hr: [190, 176], rr: [40, 34] }, 4, { 0: "Sondaje uretral bajo sedación. Orina con sangre.", 3: "Permeable. Orina sola en la bandeja. Reacciona al palpar el abdomen." }, { pain: 3, weight: 3.9, appetite: "REDUCED" });
    await orders(stay.id, at, [
      { drug: "Meloxicam", dose: "0,1 mg/kg", route: "SC", everyHours: 24, lastAgoMin: 4 * 60, product: "Meloxicam 1,5 mg/ml 10 ml", charge: true },
      { drug: "Fluidoterapia SC", dose: "50 ml", route: "SC", everyHours: 12, lastAgoMin: 80, leaveLast: true, product: "Suero fisiológico 500 ml" },
    ]);
    log.stays++;
  }

  const canela = await pet("Canela");
  if (canela) {
    const at = new Date(now.getTime() - (96 * H + 40 * MIN));
    const stay = await admitStay(db, { clinicId, petId: canela.id, kind: "HOSPITALIZATION", kennelId: await kennel("Jaula 1"), admittedAt: at, reason: "Insuficiencia renal crónica descompensada", diagnosis: "ERC estadio 3, azotemia", responsibleId: vet, dailyRateProductId: rateHosp, createdById: vet, now: at });
    await evolution(stay.id, at, { temp: [38.1, 38.4], hr: [128, 96], rr: [30, 22] }, 8, { 0: "Letárgica, halitosis urémica. Se pidieron análisis y se inició fluidoterapia.", 3: "Urea y creatinina bajan. Come con estímulo.", 8: "Muy mejor. Camina y busca atención." }, { weight: 17.1 });
    await orders(stay.id, at, [
      { drug: "Omeprazol", dose: "20 mg", route: "ORAL", everyHours: 24, lastAgoMin: 9 * 60, product: "Omeprazol 20 mg x14", charge: true },
      { drug: "Suero fisiológico", dose: "250 ml", route: "IV", everyHours: 12, lastAgoMin: 120, product: "Suero fisiológico 500 ml" },
    ]);
    log.stays++;
  }

  // ───────── Guardería ─────────
  const max = await pet("Max");
  if (max) {
    const at = zonedInstant(-2, 9, 30, tz);
    const stay = await admitStay(db, { clinicId, petId: max.id, kind: "BOARDING", kennelId: await kennel("Box 4"), admittedAt: at, expectedDischargeAt: zonedInstant(3, 18, 0, tz), dailyRateProductId: rateBoard, foodPlan: "Royal Canin Maxi 2 veces por día, 300 g cada vez", belongings: "Cama, manta azul y pelota", emergencyContact: "Sofía (hermana) 11 5555-0142", notes: "Es muy activo: paseo largo a la mañana.", createdById: reception, now: at });
    const feeds: Array<[number, string]> = [[-2, "Comió todo. Paseo de 20 minutos."], [-1.5, "Comió todo, jugó con los otros perros."], [-1, "Desayuno completo. Paseo y juego."], [-0.5, "Cena completa. Muy tranquilo."]];
    for (const [d, text] of feeds) {
      const when = new Date(zonedInstant(Math.floor(d), d % 1 === 0 ? 9 : 20, 45, tz));
      if (when.getTime() < at.getTime() + 5 * MIN || when.getTime() > now.getTime() - 5 * MIN) continue;
      await addStayEntry(db, { clinicId, stayId: stay.id, authorId: reception, kind: "FEEDING", at: when, now: when, text, appetite: "NORMAL", visibleToOwner: true });
    }
    log.stays++;
  }
  const simba = await pet("Simba");
  if (simba) {
    const at = zonedInstant(7, 10, 0, tz);
    await admitStay(db, { clinicId, petId: simba.id, kind: "BOARDING", reserve: true, kennelId: await kennel("Box 2"), admittedAt: at, expectedDischargeAt: zonedInstant(11, 17, 0, tz), dailyRateProductId: rateBoard, foodPlan: "Whiskas seco, 80 g dos veces al día", belongings: "Transportadora y rascador chico", emergencyContact: "Vecina: Ana 11 5555-0177", createdById: reception, now });
    log.stays++;
  }

  // ───────── Estadías con alta ─────────
  const zeus = await pet("Zeus");
  if (zeus) {
    const at = zonedInstant(-14, 11, 0, tz);
    const out = zonedInstant(-11, 17, 30, tz);
    const stay = await admitStay(db, { clinicId, petId: zeus.id, kind: "HOSPITALIZATION", kennelId: await kennel("Jaula 3"), admittedAt: at, reason: "Cuerpo extraño intestinal (resuelto con cirugía)", diagnosis: "Enterotomía por cuerpo extraño", responsibleId: vet, dailyRateProductId: rateHosp, createdById: vet, now: at });
    for (let k = 0; k < 6; k++) {
      const when = new Date(at.getTime() + 30 * MIN + k * 12 * H);
      await addStayEntry(db, { clinicId, stayId: stay.id, authorId: vet, kind: "VITALS", at: when, now: when, temperatureC: [38.9, 39.1, 38.7, 38.5, 38.4, 38.3][k], heartRate: [124, 118, 110, 102, 98, 96][k], respRate: [32, 30, 26, 24, 22, 22][k], painScore: [3, 2, 2, 1, 1, 0][k], appetite: k < 2 ? "NONE" : "NORMAL", weightKg: k === 0 ? 48.6 : null, text: k === 0 ? "Posoperatorio inmediato, despierta bien de la anestesia." : k === 5 ? "Sin dolor, come y evacúa normal. Herida limpia." : null });
    }
    const salt = await product("Suero fisiológico 500 ml");
    if (salt) await addStayCharge(db, { clinicId, stayId: stay.id, productId: salt, qtyMilli: 3000, actorId: vet, maxDiscountPct: 0 });
    const meloxicam = await product("Meloxicam 1,5 mg/ml 10 ml");
    if (meloxicam) await addStayCharge(db, { clinicId, stayId: stay.id, productId: meloxicam, qtyMilli: 1000, actorId: vet, maxDiscountPct: 0 });
    await dischargeStay(db, {
      clinicId,
      stayId: stay.id,
      actorId: vet,
      maxDiscountPct: 0,
      dischargedAt: out,
      now: out,
      diagnosis: "Cuerpo extraño intestinal (resuelto con enterotomía)",
      treatment: "Cirugía de enterotomía, fluidoterapia intravenosa, analgesia con meloxicam y antibiótico profiláctico.",
      evolution: "Recuperación posoperatoria sin complicaciones. Retomó la ingesta al segundo día y evacuó normal.",
      homeInstructions: "Dieta blanda 5 días. Collar isabelino hasta el retiro de puntos. Paseos cortos con correa. Consultar si vomita o deja de comer.",
      followUpDate: addDays(todayDate(tz, now), 3),
      payments: [{ method: "TRANSFER", amountCents: 6_000_000 }],
    });
    log.stays++;
  }

  const rocco = await pet("Rocco");
  if (rocco) {
    const at = zonedInstant(-9, 8, 30, tz);
    const out = zonedInstant(-5, 19, 0, tz);
    const stay = await admitStay(db, { clinicId, petId: rocco.id, kind: "BOARDING", kennelId: await kennel("Box 5"), admittedAt: at, expectedDischargeAt: out, dailyRateProductId: rateBoard, foodPlan: "Balanceado 2 veces por día", belongings: "Cama y correa", emergencyContact: "Pablo 11 5555-0190", createdById: reception, now: at });
    await addStayEntry(db, { clinicId, stayId: stay.id, authorId: reception, kind: "FEEDING", at: new Date(at.getTime() + 11 * H), now: new Date(at.getTime() + 11 * H), text: "Comió bien y jugó en el patio.", appetite: "NORMAL", visibleToOwner: true });
    await dischargeStay(db, { clinicId, stayId: stay.id, actorId: reception, maxDiscountPct: 0, dischargedAt: out, now: out, evolution: "Se portó muy bien. Comió todo, jugó con otros perros y durmió tranquilo.", homeInstructions: "Puede estar un poco cansado los primeros días.", payments: [{ method: "CASH", amountCents: 3_600_000 }] });
    log.stays++;
  }

  return log;
}
