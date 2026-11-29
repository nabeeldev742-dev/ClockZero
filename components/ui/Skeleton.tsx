import { cn } from "@/lib/utils";

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("cz-skeleton", className)}
      aria-hidden
      {...props}
    />
  );
}

export function InvestigationPageSkeleton() {
  return (
    <div className="cz-room min-h-screen">
      <div className="border-b border-cz-border py-4">
        <div className="cz-container flex items-center gap-4">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-6 w-24 rounded-pill" />
        </div>
      </div>
      <main className="cz-container cz-app-main flex flex-col gap-6">
        <Skeleton className="h-28 w-full rounded-card" />
        <Skeleton className="min-h-[320px] w-full rounded-card" />
        <Skeleton className="h-48 w-full rounded-card" />
        <Skeleton className="h-36 w-full rounded-card" />
      </main>
    </div>
  );
}

export function ReportsPageSkeleton() {
  return (
    <div className="cz-room min-h-screen">
      <div className="border-b border-cz-border py-4">
        <div className="cz-container">
          <Skeleton className="h-8 w-64" />
        </div>
      </div>
      <main className="cz-container cz-app-main flex flex-col gap-6">
        <Skeleton className="h-24 w-full rounded-card" />
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="min-h-[420px] rounded-card" />
          <Skeleton className="min-h-[320px] rounded-card" />
        </div>
      </main>
    </div>
  );
}