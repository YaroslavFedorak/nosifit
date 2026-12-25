import { useQuery } from "@tanstack/react-query";
import { useT } from "../../i18n";
import { ErrorNote, Skeleton, SkeletonRows } from "../../ui/Feedback";
import { Sheet } from "../../ui/Sheet";
import { loadGuides } from "./guides/load";

/** How to do one exercise: opened by tapping its picture. */
export function ExerciseGuideSheet({ slug, name, onClose }: { slug: string; name: string; onClose: () => void }) {
  const { locale } = useT();
  const guides = useQuery({
    queryKey: ["exercise-guides", locale],
    queryFn: () => loadGuides(locale),
    staleTime: Infinity,
    gcTime: Infinity,
  });

  return (
    <Sheet open tone="training" onClose={onClose} title={name}>
      {guides.data ? (
        <guides.data.GuideContent slug={slug} name={name} cues={guides.data.cues} />
      ) : guides.isError ? (
        <ErrorNote onRetry={() => void guides.refetch()} />
      ) : (
        <div className="space-y-5" aria-busy="true">
          <Skeleton className="h-72" />
          <SkeletonRows rows={4} />
        </div>
      )}
    </Sheet>
  );
}
