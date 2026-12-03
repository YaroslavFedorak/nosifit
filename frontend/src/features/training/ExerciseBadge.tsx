import { ExerciseIcon } from "../../design/icons";
import { cn } from "../../lib/cn";

/** The exercise pictogram on a soft training tile, at the start of a row. */
export function ExerciseBadge({ slug, large = false }: { slug: string | null | undefined; large?: boolean }) {
  return (
    <span
      data-tone="training"
      className={cn("grid shrink-0 place-items-center rounded-control bg-tone-soft text-tone", large ? "size-16" : "size-10")}
    >
      <ExerciseIcon slug={slug} size={large ? 48 : 30} />
    </span>
  );
}
