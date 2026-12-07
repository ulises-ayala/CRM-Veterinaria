"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default function ErrorState({ reset }: { error: Error; reset: () => void }) {
  return (
    <Card className="mx-auto mt-6 max-w-2xl">
      <EmptyState
        icon={<AlertTriangle strokeWidth={1.75} />}
        title="No pudimos cargar esta pantalla"
        description="Fue un problema de nuestro lado. Probá de nuevo; si sigue pasando, avisanos."
        action={<Button onClick={reset}>Reintentar</Button>}
        className="py-16"
      />
    </Card>
  );
}
