import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, LinkIcon } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { getClinicBySlug, getOwnerContext } from "@/server/auth/owner-session";
import { confirmMagicLinkAction } from "@/server/actions/portal";

export const metadata: Metadata = { title: "Entrar al portal" };

export default async function AccessPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { slug } = await params;
  const { token, error } = await searchParams;
  const clinic = await getClinicBySlug(slug);
  if (!clinic) notFound();
  if (await getOwnerContext(slug)) redirect(`/c/${slug}/portal`);

  if (!token || error) {
    return (
      <main className="py-10">
        <h1 className="text-[32px] leading-tight">Este enlace ya no sirve</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
          Los enlaces valen 30 minutos y se usan una sola vez. Pedí uno nuevo, es cuestión de unos segundos.
        </p>
        <Link href={`/c/${slug}/portal`} className={buttonClass("primary", "lg", "mt-6")}>Pedir un enlace nuevo</Link>
      </main>
    );
  }

  return (
    <main className="py-10">
      <span className="grid size-12 place-items-center rounded-2xl bg-brand-100 text-brand-700"><LinkIcon className="size-6" aria-hidden /></span>
      <h1 className="mt-5 text-[32px] leading-tight sm:text-[38px]">Todo listo para entrar</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-2">Tocá el botón para ver las mascotas de tu familia en {clinic.name}.</p>
      <form action={confirmMagicLinkAction.bind(null, slug)} className="mt-6">
        <input type="hidden" name="token" value={token} />
        <Button type="submit" size="lg" className="w-full sm:w-auto">
          Entrar a mis mascotas <ArrowRight className="size-4" aria-hidden />
        </Button>
      </form>
    </main>
  );
}
