import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { SceneBanner } from "@/components/portal/scene-banner";
import { SCENES } from "@/lib/assets";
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
      <main className="space-y-3 py-3 sm:py-6">
        <div className="glass rounded-[30px] p-2">
          <SceneBanner src={SCENES.gatoCalido} position="50% 30%" className="aspect-[16/9]" />
        </div>
        <div className="glass rounded-[30px] p-5 sm:p-7">
          <h1 className="text-[44px] leading-[0.98] tracking-[-0.045em] sm:text-[52px]">Este enlace ya no sirve</h1>
          <p className="mt-3 text-[16px] leading-relaxed text-ink-2">
            Los enlaces valen 30 minutos y se usan una sola vez. Pedí uno nuevo, es cuestión de unos segundos.
          </p>
          <Link href={`/c/${slug}/portal`} className={buttonClass("primary", "lg", "mt-6 h-14 w-full text-[16px] sm:w-auto")}>Pedir un enlace nuevo</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="space-y-3 py-3 sm:py-6">
      <div className="rise glass rounded-[30px] p-2">
        <SceneBanner src={SCENES.manosMascota} position="50% 70%" className="aspect-[16/10]" priority />
      </div>
      <div className="rise glass rounded-[30px] p-5 sm:p-7" style={{ ["--i" as string]: 1 }}>
        <h1 className="text-[44px] leading-[0.98] tracking-[-0.045em] sm:text-[52px]">Todo listo para entrar</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-ink-2">Tocá el botón para ver las mascotas de tu familia en {clinic.name}.</p>
        <form action={confirmMagicLinkAction.bind(null, slug)} className="mt-6">
          <input type="hidden" name="token" value={token} />
          <Button type="submit" size="lg" className="h-14 w-full text-[16px] sm:w-auto">
            Entrar a mis mascotas <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </Button>
        </form>
      </div>
    </main>
  );
}
