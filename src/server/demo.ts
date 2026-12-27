/** Slug de la clínica de demostración (la que recarga `/api/cron/demo-reset`). */
export const DEMO_SLUG = "san-roque";

/**
 * ¿Es la clínica demo de un despliegue en modo demo? El modo demo relaja la seguridad (el enlace del portal se ve en
 * pantalla, los emails se simulan), así que vale solo para esa clínica: una clínica real del mismo despliegue no se afecta.
 */
export function isDemoClinic(slug: string): boolean {
  return process.env.DEMO_MODE === "true" && slug === DEMO_SLUG;
}
