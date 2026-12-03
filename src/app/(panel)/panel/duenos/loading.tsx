import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-3 h-10 w-48" />
      <Skeleton className="mb-8 h-4 w-72" />
      <Skeleton className="mb-5 h-11 w-full max-w-xl" />
      <Card className="divide-y divide-line">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4">
            <Skeleton className="size-10 !rounded-full" />
            <div className="flex-1 space-y-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-32" /></div>
          </div>
        ))}
      </Card>
    </div>
  );
}
