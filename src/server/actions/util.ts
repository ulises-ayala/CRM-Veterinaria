import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import type { ActionResult } from "@/lib/schemas";
import { ForbiddenError } from "@/server/auth/staff";
import { DomainError } from "@/server/services/events";

/** Envuelve una mutación: valida errores conocidos y devuelve un resultado serializable. */
export async function run<T extends object>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    revalidatePath("/panel", "layout");
    return { ok: true, ...data };
  } catch (e) {
    if (e instanceof ZodError) {
      return {
        ok: false,
        error: e.issues[0]?.message ?? "Revisá los datos ingresados.",
        fieldErrors: e.flatten().fieldErrors as Record<string, string[]>,
      };
    }
    if (e instanceof DomainError) return { ok: false, error: e.message, ...(e.code ? { code: e.code } : {}) };
    if (e instanceof ForbiddenError) return { ok: false, error: e.message };
    // Next.js usa excepciones para redirect/notFound: dejarlas pasar.
    if (e && typeof e === "object" && "digest" in e) throw e;
    console.error("[action]", e);
    return { ok: false, error: "Algo salió mal de nuestro lado. Probá de nuevo en un momento." };
  }
}

export function formObject(fd: FormData): Record<string, FormDataEntryValue> {
  const out: Record<string, FormDataEntryValue> = {};
  for (const [k, v] of fd.entries()) out[k] = v;
  return out;
}
