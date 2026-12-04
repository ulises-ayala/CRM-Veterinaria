import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/figtree";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: { default: "Huella — gestión para veterinarias", template: "%s · Huella" },
  description: "Pacientes, vacunas, recordatorios y turnos en un solo lugar. Hecho para veterinarias.",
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
