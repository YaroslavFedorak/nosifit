import { useState } from "react";
import type { LoggedExercise } from "../../api/types";
import { exerciseFromOption, totalSets, totalVolume } from "../../domain/training";
import { useT } from "../../i18n";
import { useServerText } from "../../i18n/server";
import { num } from "../../lib/format";
import { Group, Row, Stat } from "../../ui/Layout";
import { ExerciseBadge } from "./ExerciseBadge";
import { ExercisePicker } from "./ExercisePicker";
import { ExerciseSheet } from "./ExerciseSheet";
import { setsLabel } from "./useWorkout";

interface Editable {
  exercises: LoggedExercise[];
  busy: boolean;
  /** Saves the whole list; a failed save has already said so. */
  persist: (exercises: LoggedExercise[]) => Promise<void>;
}

export function WorkoutTotals({ exercises }: { exercises: LoggedExercise[] }) {
  const { t } = useT();
  return (
    <div className="grid grid-cols-3 gap-4">
      <Stat value={exercises.length} label={t("workout.exercises")} />
      <Stat value={totalSets(exercises)} label={t("workout.sets")} />
      <Stat value={num(totalVolume(exercises), 0)} unit={t("unit.kg")} label={t("workout.volume")} />
    </div>
  );
}

/** The logged exercises. A tap opens the sets of one, to correct or remove it. */
export function ExerciseList({ exercises, busy, persist }: Editable) {
  const { t } = useT();
  const text = useServerText();
  const [editing, setEditing] = useState<string | null>(null);
  const opened = exercises.find((exercise) => exercise.id === editing);
  const change = (next: LoggedExercise[]) =>
    void persist(next)
      .then(() => setEditing(null))
      .catch(() => undefined);

  return (
    <>
      <Group>
        {exercises.map((exercise) => (
          <div key={exercise.id} className="flex items-center pl-4">
            <ExerciseBadge slug={exercise.slug} name={text.exercise(exercise.slug, exercise.name)} />
            <Row
              className="min-w-0 flex-1 pl-3"
              title={text.exercise(exercise.slug, exercise.name)}
              subtitle={setsLabel(exercise, t)}
              chevron
              onClick={() => setEditing(exercise.id)}
            />
          </div>
        ))}
      </Group>
      {opened && (
        <ExerciseSheet
          key={opened.id}
          exercise={opened}
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={(next) => change(exercises.map((exercise) => (exercise.id === next.id ? next : exercise)))}
          onRemove={() => change(exercises.filter((exercise) => exercise.id !== opened.id))}
        />
      )}
    </>
  );
}

/** Adds exercises one tap at a time; every pick is saved at once. */
export function AddExercises({ exercises, busy, persist, onClose }: Editable & { onClose: () => void }) {
  const { t } = useT();
  return (
    <ExercisePicker
      title={t("exercise.add")}
      taken={new Set(exercises.map((exercise) => exercise.id))}
      busy={busy}
      onPick={(option) => persist([...exercises, exerciseFromOption(option)])}
      onUnpick={(id) => persist(exercises.filter((exercise) => exercise.id !== id))}
      onClose={onClose}
    />
  );
}
