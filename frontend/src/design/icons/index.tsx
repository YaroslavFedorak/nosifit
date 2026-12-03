import { EXERCISE_ICONS } from "./exercises";
import { SPORT_ICONS } from "./sports";

const FALLBACK = SPORT_ICONS.free ?? "";

interface IconProps {
  size?: number;
  className?: string;
}

/* The markup comes only from the static tables in this folder, never from data. */
function Pictogram({ markup, size = 40, className }: IconProps & { markup: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={className}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}

export function hasExerciseIcon(slug: string | null | undefined): boolean {
  return !!slug && slug in EXERCISE_ICONS;
}

export function ExerciseIcon({ slug, ...props }: IconProps & { slug: string | null | undefined }) {
  const markup = (slug && EXERCISE_ICONS[slug]) || FALLBACK;
  return <Pictogram markup={markup} {...props} />;
}

export function SportIcon({ sport, ...props }: IconProps & { sport: string }) {
  return <Pictogram markup={SPORT_ICONS[sport] ?? FALLBACK} {...props} />;
}
