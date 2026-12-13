import PageSkeleton from "@/components/ui/PageSkeleton";

// The dashboard shell stays visible while the page content loads.
export default function DashboardLoading() {
  return <PageSkeleton variant="dashboard" label="Loading dashboard" />;
}
