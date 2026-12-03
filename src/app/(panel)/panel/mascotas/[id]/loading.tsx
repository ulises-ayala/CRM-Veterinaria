import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-5 h-4 w-24" />
      <div className="mb-8 rounded-[1.5rem] border border-line bg-surface p-8">
        <div className="flex gap-6">
          <Skeleton className="size-28 !rounded-[1.75rem]" />
          <div className="flex-1 space-y-3"><Skeleton className="h-12 w-56" /><Skeleton className="h-5 w-40" /><Skeleton className="h-6 w-72" /></div>
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Skeleton className="h-96 !rounded-[1rem]" />
        <div className="space-y-6"><Skeleton className="h-56 !rounded-[1rem]" /><Skeleton className="h-64 !rounded-[1rem]" /></div>
      </div>
    </div>
  );
}
