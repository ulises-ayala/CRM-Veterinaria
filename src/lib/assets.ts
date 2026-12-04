/** Rutas de assets visuales (ver public/images/CREDITS.md para fuentes y licencias). */

export const SCENES = {
  /** Veterinario atendiendo a un perro en consultorio luminoso (vertical 2:3). */
  consultorio: "/images/scenes/consultorio.webp",
  /** Dueña abrazando a su golden en el sillón (horizontal 3:2). */
  hogarAbrazo: "/images/scenes/hogar-abrazo.webp",
  /** Gato en primer plano mirando a cámara, fondo cálido (horizontal 3:2). */
  gatoCalido: "/images/scenes/gato-calido.webp",
  /** Manos sosteniendo un gatito (horizontal 3:2). */
  manosMascota: "/images/scenes/manos-mascota.webp",
  /** Border collie en el piso claro de una clínica, una mano lo acaricia (horizontal 3:2, 2400px, héroe del landing). */
  heroClinica: "/images/scenes/hero-clinica.webp",
  /** Veterinario revisando a un perro de cerca (horizontal 3:2). */
  consultaCercana: "/images/scenes/consulta-cercana.webp",
  /** Mujer leyendo con su perro junto a la ventana (horizontal 16:9). */
  hogarVentana: "/images/scenes/hogar-ventana.webp",
  /** Gato naranja asomado a la ventana a contraluz (horizontal 3:2). */
  gatoVentana: "/images/scenes/gato-ventana.webp",
} as const;

/** SVG de 400x300 (viewBox). Trazo `currentColor` (tinta por defecto #1f2a3a) + manchas #4aa8e8 / #e9a86a. */
export const ILLUSTRATIONS = {
  emptyPets: "/images/illustrations/empty-pets.svg",
  emptyAgenda: "/images/illustrations/empty-agenda.svg",
  emptyReminders: "/images/illustrations/empty-reminders.svg",
  success: "/images/illustrations/success.svg",
  portalEmpty: "/images/illustrations/portal-empty.svg",
  welcome: "/images/illustrations/welcome.svg",
} as const;

export type SceneKey = keyof typeof SCENES;
export type IllustrationKey = keyof typeof ILLUSTRATIONS;

/** Foto demo de una mascota por nombre (mismo slug que usa el seed). */
export function petPhotoPath(name: string): string {
  return `/images/pets/${name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()}.webp`;
}
