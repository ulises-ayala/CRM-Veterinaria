import Link from "next/link";
import { PawPrint } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60dvh] w-full max-w-md items-center py-6">
      <EmptyState
        className="glass w-full rounded-[30px]"
        icon={<PawPrint />}
        title="No encontramos esa página"
        description="Puede que el enlace esté incompleto o que la mascota no figure en tu cuenta."
        action={<Link href="/" className={buttonClass("secondary")}>Ir al inicio</Link>}
      />
    </main>
  );
}
