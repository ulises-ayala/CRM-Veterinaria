import * as React from "react";
import { Hourglass } from "lucide-react";
import { EmptyState } from "./empty-state";
import { Card } from "./card";

export function ComingSoon({ title, text, icon }: { title: string; text: string; icon?: React.ReactNode }) {
  return (
    <Card>
      <EmptyState icon={icon ?? <Hourglass />} title={title} description={text} className="py-24" />
    </Card>
  );
}
