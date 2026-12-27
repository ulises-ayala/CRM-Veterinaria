import { headers } from "next/headers";

/** Origen público de la request actual (respeta el proxy de Vercel). Para armar enlaces absolutos. */
export async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Origen de los enlaces que salen por email: el dominio oficial (APP_URL) si está configurado; si no, el de la request. */
export async function emailOrigin(): Promise<string> {
  return process.env.APP_URL?.replace(/\/$/, "") || requestOrigin();
}
