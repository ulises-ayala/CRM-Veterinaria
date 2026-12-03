import { cookies } from "next/headers";
import { SESSION_MAX_AGE, signSession, verifySession, type SessionPayload } from "./jwt";

export { STAFF_COOKIE, OWNER_COOKIE } from "./jwt";

export async function setSessionCookie(name: string, payload: SessionPayload) {
  const token = await signSession(payload);
  const store = await cookies();
  store.set(name, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSessionCookie(name: string) {
  const store = await cookies();
  store.delete(name);
}

export async function readSession(name: string): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifySession(store.get(name)?.value);
}
