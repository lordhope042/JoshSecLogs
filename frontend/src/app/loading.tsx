import PageSkeleton from "@/components/ui/PageSkeleton";

// Covers public, auth, shop, and other root-level route transitions.
export default function Loading() {
  return <PageSkeleton fullscreen variant="public" label="Loading page" />;
}
