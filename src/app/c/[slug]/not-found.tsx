import Link from "next/link";
import { PawPrint } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md items-center px-6">
      <EmptyState
        icon={<PawPrint />}
        title="No encontramos esa página"
        description="Puede que el enlace esté incompleto o que la mascota no figure en tu cuenta."
        action={<Link href="/" className={buttonClass("secondary")}>Ir al inicio</Link>}
      />
    </main>
  );
}
