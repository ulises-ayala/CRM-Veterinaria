"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default function ErrorState({ reset }: { error: Error; reset: () => void }) {
  return (
    <Card>
      <EmptyState
        icon={<AlertTriangle />}
        title="No pudimos armar las estadísticas"
        description="Fue un problema de nuestro lado. Probá de nuevo; si sigue pasando, avisanos."
        action={<Button onClick={reset}>Reintentar</Button>}
      />
    </Card>
  );
}
