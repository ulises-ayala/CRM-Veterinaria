"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function ErrorState({ reset }: { error: Error; reset: () => void }) {
  return (
    <EmptyState
      icon={<AlertTriangle />}
      title="No pudimos cargar esta pantalla"
      description="Fue un problema de nuestro lado. Probá de nuevo; si sigue pasando, avisanos."
      action={<Button onClick={reset}>Reintentar</Button>}
      className="py-20"
    />
  );
}
