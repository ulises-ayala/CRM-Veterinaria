import type { Metadata, Viewport } from "next";
import "@fontsource-variable/urbanist";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { themeScript } from "@/components/theme/theme-script";

export const metadata: Metadata = {
  // Base de las URLs absolutas (imagen de vista previa). Sin APP_URL, en Vercel Next usa el dominio de producción.
  metadataBase: process.env.APP_URL ? new URL(process.env.APP_URL) : undefined,
  title: { default: "Huella — gestión para veterinarias", template: "%s · Huella" },
  description: "Historia clínica, agenda, sala de espera, internación, ventas, caja y estadísticas en un solo sistema. Con recordatorios de vacunas y portal para los dueños. Hecho para veterinarias.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#a3b4c6" },
    { media: "(prefers-color-scheme: dark)", color: "#1d232b" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // La clase `dark` la pone el script antes de hidratar: no es un desajuste real
    <html lang="es-AR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
