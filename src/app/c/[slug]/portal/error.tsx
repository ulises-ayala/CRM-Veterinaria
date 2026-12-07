"use client";

import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function PortalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="py-6">
      <EmptyState
        className="glass rounded-[30px]"
        icon={<TriangleAlert />}
        title="Algo no salió bien"
        description="No pudimos cargar tus datos. Probá de nuevo en un momento."
        action={<Button onClick={reset} variant="secondary">Reintentar</Button>}
      />
    </main>
  );
}
