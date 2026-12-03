import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-3 h-10 w-64" />
      <Skeleton className="mb-10 h-4 w-96 max-w-full" />
      <Skeleton className="mb-3 h-7 w-40" />
      <Card className="divide-y divide-line">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4">
            <div className="flex-1 space-y-2"><Skeleton className="h-4 w-56" /><Skeleton className="h-3 w-40" /></div>
            <Skeleton className="h-7 w-24 !rounded-full" /><Skeleton className="h-8 w-20" />
          </div>
        ))}
      </Card>
    </div>
  );
}
