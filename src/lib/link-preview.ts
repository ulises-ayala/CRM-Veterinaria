import type { Metadata } from "next";

const title = "Huella — gestión para veterinarias";
const description = "Fichas, vacunas, agenda, internación, ventas y caja en un solo lugar. Te recuerda a quién avisarle por la próxima vacuna. Probalo 1 mes gratis.";
const image = {
  url: "/images/brand/vista-previa.jpg", // se regenera con scripts/brand-images.mjs
  width: 1200,
  height: 630,
  alt: "Huella: que no se te pase ninguna vacuna",
};

/**
 * Vista previa al compartir el link por WhatsApp o redes. Va solo en las páginas de Huella (landing y login), no en el
 * layout raíz: el portal de los dueños lleva la marca de cada clínica y no tiene que mostrar la nuestra.
 */
export const linkPreview: Metadata = {
  openGraph: { type: "website", locale: "es_AR", siteName: "Huella", title, description, images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image] },
};
