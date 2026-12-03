"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { STAFF_COOKIE, clearSessionCookie, setSessionCookie } from "@/server/auth/session";
import { loginSchema } from "@/lib/schemas";

export interface LoginState {
  error?: string;
  fieldErrors?: { email?: string; password?: string };
  email?: string;
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) {
    const f = parsed.error.flatten().fieldErrors;
    return { email, fieldErrors: { email: f.email?.[0], password: f.password?.[0] } };
  }

  // El email es único por clínica: probamos contra todas las cuentas con ese email.
  const candidates = await db.staffUser.findMany({ where: { email: parsed.data.email } });
  let match = null;
  for (const c of candidates) {
    if (await bcrypt.compare(parsed.data.password, c.passwordHash)) {
      match = c;
      break;
    }
  }
  if (!match) return { email, error: "El email o la contraseña no coinciden. Revisalos e intentá de nuevo." };

  await setSessionCookie(STAFF_COOKIE, { typ: "staff", sub: match.id, clinicId: match.clinicId, role: match.role });

  const next = String(formData.get("next") ?? "");
  redirect(next.startsWith("/panel") ? next : "/panel");
}

export async function logoutAction() {
  await clearSessionCookie(STAFF_COOKIE);
  redirect("/login");
}
