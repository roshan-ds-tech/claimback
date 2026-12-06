import { PageSkeleton } from "@/components/layout/Skeleton";

export default function Loading() {
  return <PageSkeleton cards={2} label="Loading your result" />;
}
