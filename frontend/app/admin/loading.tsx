import PageSkeleton from "@/components/ui/PageSkeleton";

// The admin shell stays visible while an admin page loads.
export default function AdminLoading() {
  return <PageSkeleton variant="admin" label="Loading admin page" />;
}
