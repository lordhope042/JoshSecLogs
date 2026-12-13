import { cn } from "@/lib/utils";

interface PageSkeletonProps {
  variant?: "public" | "dashboard" | "admin";
  fullscreen?: boolean;
  label?: string;
}

function SkeletonBar({ className }: { className?: string }) {
  return <div className={cn("skeleton-shimmer rounded-xl", className)} />;
}

function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={cn("skeleton-3d-card rounded-2xl border border-slate-200/80 bg-white/80 p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.04]", className)}>
      <SkeletonBar className="h-3 w-1/3" />
      <SkeletonBar className="mt-4 h-8 w-2/3" />
      <SkeletonBar className="mt-3 h-3 w-1/2" />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-3">
          <SkeletonBar className="h-5 w-32" />
          <SkeletonBar className="h-10 w-72 max-w-[80vw]" />
          <SkeletonBar className="h-4 w-96 max-w-[90vw]" />
        </div>
        <SkeletonBar className="h-11 w-36" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => <SkeletonCard key={index} />)}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.75fr)]">
        <SkeletonCard className="h-72" />
        <SkeletonCard className="h-72" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => <SkeletonCard key={index} className="h-24" />)}
      </div>
    </div>
  );
}

function AdminSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-3">
          <SkeletonBar className="h-4 w-28" />
          <SkeletonBar className="h-9 w-64" />
        </div>
        <SkeletonBar className="h-10 w-32" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => <SkeletonCard key={index} />)}
      </div>
      <div className="skeleton-3d-card overflow-hidden rounded-2xl border border-slate-200/80 bg-white/80 p-5 dark:border-white/10 dark:bg-white/[0.04]">
        <SkeletonBar className="mb-5 h-4 w-40" />
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <SkeletonBar key={index} className="h-12 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

function PublicSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-8">
      <div className="skeleton-3d-card overflow-hidden rounded-[32px] border border-slate-200/80 bg-white/80 p-8 dark:border-white/10 dark:bg-white/[0.04] sm:p-12">
        <SkeletonBar className="h-5 w-36" />
        <SkeletonBar className="mt-6 h-14 w-3/4 max-w-2xl" />
        <SkeletonBar className="mt-4 h-5 w-full max-w-xl" />
        <SkeletonBar className="mt-8 h-12 w-40" />
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => <SkeletonCard key={index} className="h-40" />)}
      </div>
    </div>
  );
}

export default function PageSkeleton({
  variant = "public",
  fullscreen = false,
  label = "Loading page",
}: PageSkeletonProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={cn(
        "relative overflow-hidden text-slate-900 dark:text-white",
        fullscreen ? "fixed inset-0 z-[100] min-h-screen bg-[#f7f9fc] p-6 dark:bg-[#020a13] sm:p-10" : "min-h-[60vh]",
      )}
    >
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-orange-400/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-cyan-400/10 blur-3xl" />
      <div className="relative mx-auto max-w-7xl py-6 sm:py-10">
        {variant === "dashboard" && <DashboardSkeleton />}
        {variant === "admin" && <AdminSkeleton />}
        {variant === "public" && <PublicSkeleton />}
      </div>
    </div>
  );
}
