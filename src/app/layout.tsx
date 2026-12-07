import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: { default: "Huella — gestión para veterinarias", template: "%s · Huella" },
  description: "Historia clínica, agenda, sala de espera, internación, ventas, caja y estadísticas en un solo sistema. Con recordatorios de vacunas y portal para los dueños. Hecho para veterinarias.",
};

export const viewport: Viewport = {
  themeColor: "#f6f1e8",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR">
      <body className="min-h-dvh">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
