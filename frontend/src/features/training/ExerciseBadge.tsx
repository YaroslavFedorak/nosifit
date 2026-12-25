import { Play } from "lucide-react";
import { useState } from "react";
import { ExerciseIcon, hasExerciseIcon } from "../../design/icons";
import { useT } from "../../i18n";
import { cn } from "../../lib/cn";
import { ExerciseGuideSheet } from "./ExerciseGuideSheet";

/**
 * The exercise pictogram on a soft training tile, at the start of a row.
 * Tapping it shows how the exercise is done, so it must not sit inside
 * another button: put it beside the row's own one.
 */
export function ExerciseBadge({ slug, name, large = false }: { slug: string | null | undefined; name: string; large?: boolean }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const tile = cn("grid shrink-0 place-items-center rounded-control bg-tone-soft text-tone", large ? "size-16" : "size-10");
  const icon = <ExerciseIcon slug={slug} size={large ? 48 : 30} />;

  if (!slug || !hasExerciseIcon(slug)) {
    return (
      <span data-tone="training" className={tile}>
        {icon}
      </span>
    );
  }
  const label = t("guide.open", { name });
  return (
    <>
      <button
        type="button"
        data-tone="training"
        aria-label={label}
        aria-haspopup="dialog"
        title={label}
        onClick={() => setOpen(true)}
        // The ring around the tile makes it 48px for a finger.
        className={cn(tile, "press relative after:absolute after:-inset-1 after:content-['']")}
      >
        {icon}
        <span className={cn("absolute -bottom-1 -right-1 grid place-items-center rounded-pill bg-tone text-paper", large ? "size-5" : "size-4")} aria-hidden="true">
          <Play size={large ? 10 : 8} fill="currentColor" />
        </span>
      </button>
      {open && <ExerciseGuideSheet slug={slug} name={name} onClose={() => setOpen(false)} />}
    </>
  );
}
