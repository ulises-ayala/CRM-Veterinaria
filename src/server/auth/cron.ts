import { timingSafeEqual } from "node:crypto";

/** Jobs programados (Vercel Cron manda `Authorization: Bearer <CRON_SECRET>`). Sin secreto configurado, nadie pasa. */
export function cronAuthorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const a = Buffer.from(req.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}
