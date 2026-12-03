import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-3 h-4 w-32" />
      <Skeleton className="mb-3 h-11 w-80 max-w-full" />
      <Skeleton className="mb-9 h-4 w-96 max-w-full" />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="space-y-4 p-5">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </Card>
        <Skeleton className="h-52 !rounded-[1rem]" />
      </div>
    </div>
  );
}
