import { redirect } from "next/navigation";

/** Dirección corta para compartir o imprimir (huella.app/c/san-roque): lleva directo al portal. */
export default async function ClinicShortLink({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/c/${slug}/portal`);
}
