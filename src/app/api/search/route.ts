import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/server/db";
import { STAFF_COOKIE, readSession } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { searchGlobal } from "@/server/services/search";
import { searchProducts } from "@/server/services/catalog";
import { promoPrice, formatQty } from "@/lib/sales-math";
import { formatARS } from "@/lib/money";

export const dynamic = "force-dynamic";

/** Buscador global del panel. El clinicId sale SIEMPRE de la sesión. */
export async function GET(req: NextRequest) {
  const session = await readSession(STAFF_COOKIE);
  if (!session || session.typ !== "staff") return NextResponse.json({ hits: [] }, { status: 401 });
  const user = await db.staffUser.findFirst({ where: { id: session.sub, clinicId: session.clinicId }, select: { clinicId: true, role: true } });
  if (!user) return NextResponse.json({ hits: [] }, { status: 401 });
  const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 80);
  const petsOnly = req.nextUrl.searchParams.get("scope") === "pets";
  const hits = await searchGlobal(db, user.clinicId, q, petsOnly ? 8 : 6, { petsOnly });
  if (petsOnly) return NextResponse.json({ hits });

  // Productos y servicios: quien puede ver el inventario va a la ficha del producto; el resto, al POS con el ítem cargado.
  const products = await searchProducts(db, user.clinicId, q, 5);
  const viewInventory = can(user.role, "inventory_view");
  const productHits = products.map((p) => ({
    type: "product" as const,
    id: p.id,
    title: p.name,
    subtitle: [
      p.code,
      p.priceMode === "OPEN" ? "precio abierto" : formatARS(promoPrice(p.priceCents, p.promoDiscountPct)),
      p.kind === "PRODUCT" && p.trackStock ? `stock ${formatQty(p.stockMilli, p.unitLabel)}` : null,
    ].filter(Boolean).join(" · "),
    href: viewInventory ? `/panel/inventario/productos/${p.id}` : `/panel/ventas/nueva?agregar=${p.id}`,
    kind: p.kind,
  }));
  return NextResponse.json({ hits: [...hits, ...productHits] });
}
