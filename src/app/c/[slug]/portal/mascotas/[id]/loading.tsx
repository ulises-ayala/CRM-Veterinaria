import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="py-6" aria-busy="true" aria-label="Cargando">
      <Skeleton className="h-5 w-28" />
      <div className="mt-5 flex items-center gap-4">
        <Skeleton className="size-[88px] rounded-[1.75rem]" />
        <div className="flex-1 space-y-2"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-4 w-2/3" /></div>
      </div>
      <Skeleton className="mt-6 h-16 w-full rounded-[0.95rem]" />
      <Skeleton className="mt-6 h-48 w-full rounded-card" />
      <Skeleton className="mt-6 h-64 w-full rounded-card" />
    </main>
  );
}
