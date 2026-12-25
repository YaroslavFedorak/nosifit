import { useEffect, useMemo, useRef, useState } from "react";
import { useSaveSession } from "../../api/mutations";
import { useTrainingSession } from "../../api/queries";
import type { LoggedExercise, SetEntry } from "../../api/types";
import { entriesOf, isTimed } from "../../domain/training";
import { useT, type I18n } from "../../i18n";
import { dateText, isoDay, num, parseDay } from "../../lib/format";
import { toast } from "../../lib/toast";

/**
 * Today's workout and the one way to change it: the whole list is sent and
 * replaces what the server has. The session is remembered from the first
 * save, so a second change made before the list reloads edits the same
 * session instead of starting another.
 *
 * A workout belongs to the day it started on. After midnight today's list no
 * longer has it, so while the player is open (`playing`) it is kept here and
 * goes on being saved; otherwise the rest of it would become a second workout.
 */
export function useWorkout(playing: boolean) {
  const { t, locale } = useT();
  const session = useTrainingSession();
  const save = useSaveSession("today");
  const target = useRef<{ id: number; date: string } | null>(null);
  const [earlierDay, setEarlierDay] = useState<string | null>(null);
  const openedOn = useMemo(() => isoDay(), [playing]);

  if (!playing || !target.current) {
    if (session.data) target.current = session.data;
    else if (session.data === null && !save.isPending) target.current = null;
  }

  const persist = async (exercises: LoggedExercise[]): Promise<void> => {
    const saved = await save.mutateAsync({
      sessionId: target.current?.id ?? null,
      date: target.current?.date,
      startedOn: playing ? openedOn : isoDay(),
      exercises,
    });
    target.current = saved.id === null ? null : saved;
    setEarlierDay(saved.id === null || saved.is_today ? null : saved.date);
  };

  // The tab shows a new, empty day by now: say where the workout is.
  useEffect(() => {
    if (!earlierDay || playing) return;
    toast(t("workout.savedFor", { day: dateText(locale, parseDay(earlierDay), { day: "numeric", month: "long" }) }));
    setEarlierDay(null);
  }, [earlierDay, playing]);

  return {
    /** The day the workout in hand is saved on. */
    date: target.current?.date,
    loading: session.isPending,
    failed: session.isLoadingError,
    /** The last refresh failed: the list is the one known before it. */
    outdated: session.isRefetchError,
    retry: () => void session.refetch(),
    retrying: session.isFetching,
    exercises: session.data?.exercises ?? [],
    persist,
    busy: save.isPending,
  };
}

/** One set in words: "10 × 40 кг", "12 повт.", "30 с". A line never breaks inside it. */
export function setLabel(entry: SetEntry, timed: boolean, t: I18n["t"]): string {
  const load = entry.load ? ` × ${num(entry.load)} ${t("unit.kg")}` : "";
  const amount = timed ? `${entry.duration_sec ?? 0} ${t("unit.s")}` : load ? `${entry.reps ?? 0}` : `${entry.reps ?? 0} ${t("unit.reps")}`;
  return `${amount}${load}`.replaceAll(" ", "\u00a0");
}

/** An exercise's sets in one line: "3 × 10 × 40 кг" when they match, each set otherwise. */
export const setsLabel = (exercise: LoggedExercise, t: I18n["t"]): string => entriesLabel(entriesOf(exercise), isTimed(exercise), t);

export function entriesLabel(entries: SetEntry[], timed: boolean, t: I18n["t"]): string {
  const labels = entries.map((entry) => setLabel(entry, timed, t));
  const first = labels[0];
  if (first && labels.every((label) => label === first)) return `${entries.length} × ${first}`;
  return labels.join(", ");
}

/** A planned line: "3 × 10" or "3 × 30 с". */
export function planLabel(entry: { sets: number | null; reps: string | number | null; duration_sec: number | null; measurement_type: string }, t: I18n["t"]): string {
  const sets = entry.sets ?? 3;
  return isTimed(entry) ? `${sets} × ${entry.duration_sec ?? 30} ${t("unit.s")}` : `${sets} × ${entry.reps ?? 10}`;
}
