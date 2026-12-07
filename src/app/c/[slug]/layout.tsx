import { notFound } from "next/navigation";
import { BrandScope } from "@/components/ui/brand-scope";
import { ClinicHeader } from "@/components/portal/clinic-header";
import { ContactBar } from "@/components/portal/contact-bar";
import { getClinicBySlug, getOwnerContext } from "@/server/auth/owner-session";
import { ownerLogoutAction } from "@/server/actions/portal";
import { whatsappLink } from "@/lib/format";

export default async function ClinicLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const clinic = await getClinicBySlug(slug);
  if (!clinic) notFound();
  const ctx = await getOwnerContext(slug);
  const hello = ctx ? `Hola! Soy ${ctx.owner.firstName} ${ctx.owner.lastName}.` : "Hola!";
  const wa = whatsappLink(clinic.phone, `${hello} Les escribo desde el portal de ${clinic.name}.`);

  return (
    <BrandScope color={clinic.primaryColor}>
      <div className="flex min-h-dvh flex-col pb-32">
        <ClinicHeader name={clinic.name} logoUrl={clinic.logoUrl} logout={ctx ? ownerLogoutAction.bind(null, slug) : undefined} />
        <div className="mx-auto w-full max-w-2xl flex-1 px-3 sm:px-5">{children}</div>
        <footer className="mx-auto w-full max-w-2xl px-6 pt-10 text-[13px] text-ink-2 sm:px-8">
          {clinic.address && <p>{clinic.address}</p>}
          <p className="mt-1 text-ink-3">Con tecnología Huella</p>
        </footer>
      </div>
      <ContactBar clinicName={clinic.name} whatsappHref={wa} phone={clinic.phone} />
    </BrandScope>
  );
}
