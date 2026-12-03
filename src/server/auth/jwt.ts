import { SignJWT, jwtVerify } from "jose";

export const STAFF_COOKIE = "huella_staff";
export const OWNER_COOKIE = "huella_owner";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

export type StaffSessionPayload = { typ: "staff"; sub: string; clinicId: string; role: string };
export type OwnerSessionPayload = { typ: "owner"; sub: string; clinicId: string };
export type SessionPayload = StaffSessionPayload | OwnerSessionPayload;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET no está configurado (mínimo 16 caracteres).");
  return new TextEncoder().encode(s);
}

export async function signSession(payload: SessionPayload, maxAge = SESSION_MAX_AGE) {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${maxAge}s`)
    .sign(secret());
}

export async function verifySession(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (payload.typ !== "staff" && payload.typ !== "owner") return null;
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}
