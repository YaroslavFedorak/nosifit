import { ArrowLeft, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useSaveSession } from "../../api/mutations";
import { useTrainingDay } from "../../api/queries";
import type { LoggedExercise, TrainingDayDetails } from "../../api/types";
import { useT } from "../../i18n";
import type { Locale } from "../../lib/bootstrap";
import { capitalize, dateText, isoDay, longDay, oldestDay, parseDay } from "../../lib/format";
import { Button, ButtonLink } from "../../ui/Button";
import { DaySwitcher } from "../../ui/Calendar";
import { Empty, ErrorNote, Skeleton } from "../../ui/Feedback";
import { TrainingCalendar } from "./TrainingCalendar";
import { AddExercises, ExerciseList, WorkoutTotals } from "./WorkoutParts";

/** The address of one day of the history. */
export const dayPath = (date: string): string => `/training?tab=history&day=${date}`;

/** A day of another year names the year, in a shorter form so that it fits a phone. */
function dayTitle(locale: Locale, iso: string): string {
  const date = parseDay(iso);
  if (date.getFullYear() === new Date().getFullYear()) return longDay(locale, date);
  return capitalize(dateText(locale, date, { weekday: "short", day: "numeric", month: "short", year: "numeric" }));
}

/** One workout of the day, edited the way today's is: the whole list is sent and every change is saved at once. */
function DayWorkout({ date, session, title }: { date: string; session?: TrainingDayDetails["sessions"][number]; title?: string }) {
  const { t } = useT();
  const save = useSaveSession("day");
  const [picking, setPicking] = useState(false);
  // The id and not a flag: once this workout is gone, the next one of the day stands in its place.
  const [confirming, setConfirming] = useState<number | null>(null);
  const exercises = session?.exercises ?? [];
  const canAdd = session !== undefined || date >= oldestDay();
  const persist = async (next: LoggedExercise[]) => {
    await save.mutateAsync({ sessionId: session?.session_id ?? null, date, exercises: next });
  };
  const remove = () => void persist([]).catch(() => undefined);
  const add = (
    <Button variant="primary" size="lg" icon={<Plus size={18} aria-hidden="true" />} onClick={() => setPicking(true)}>
      {t("exercise.add")}
    </Button>
  );

  return (
    <section aria-label={title}>
      {title && <h2 className="mb-4 text-md">{title}</h2>}
      {exercises.length > 0 ? (
        <div className="grid grid-cols-1 gap-x-[var(--gap-columns)] gap-y-6 desk:grid-cols-12 desk:items-start">
          <div className="space-y-6 desk:col-span-5 desk:col-start-8 desk:row-start-1">
            <WorkoutTotals exercises={exercises} />
            {add}
          </div>
          <div className="space-y-4 desk:col-span-7 desk:col-start-1 desk:row-start-1">
            <ExerciseList key={session?.session_id} exercises={exercises} busy={save.isPending} persist={persist} />
            {confirming === session?.session_id ? (
              <div className="flex gap-2">
                <Button block onClick={() => setConfirming(null)}>
                  {t("common.cancel")}
                </Button>
                <Button variant="danger" block busy={save.isPending} onClick={remove}>
                  {t("plan.deleteConfirm")}
                </Button>
              </div>
            ) : (
              <Button variant="danger" onClick={() => setConfirming(session?.session_id ?? null)}>
                {t("history.delete")}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <Empty title={t("history.dayEmpty")} text={t(canAdd ? "history.dayEmptyText" : "history.dayTooOld")} action={canAdd && add} />
      )}
      {picking && <AddExercises exercises={exercises} busy={save.isPending} persist={persist} onClose={() => setPicking(false)} />}
    </section>
  );
}

/** One day of the history, to put right or to fill in. */
export function WorkoutDay({ date }: { date: string }) {
  const { t, locale } = useT();
  const navigate = useNavigate();
  const day = useTrainingDay(date, true);
  const [calendar, setCalendar] = useState(false);
  const goTo = (next: string) => void navigate(dayPath(next), { replace: true });

  // It opens from a list that may be scrolled far down. The braces matter: newer
  // browsers return a promise here, and React would call it as the clean-up.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const sessions = day.data?.sessions ?? [];

  return (
    <div data-tone="training">
      <ButtonLink to="/training?tab=history" variant="quiet" icon={<ArrowLeft size={16} aria-hidden="true" />} className="-ml-4 mb-1">
        {t("history.back")}
      </ButtonLink>
      <DaySwitcher date={date} label={date === isoDay() ? t("food.day.today") : dayTitle(locale, date)} onChange={goTo} onCalendar={() => setCalendar(true)} />
      {day.isLoadingError ? (
        <ErrorNote busy={day.isFetching} onRetry={() => void day.refetch()} />
      ) : day.isPending ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-16" />
          <Skeleton className="h-40" />
        </div>
      ) : (
        <div className="space-y-10">
          {day.isError && <ErrorNote outdated busy={day.isFetching} onRetry={() => void day.refetch()} />}
          {/* Keyed by place, not by id: the first save gives the workout an id, and the open picker must live on. */}
          {(sessions.length > 0 ? sessions : [undefined]).map((session, index) => (
            <DayWorkout
              key={`${date}/${index}`}
              date={date}
              session={session}
              title={sessions.length > 1 ? t("history.workoutN", { n: index + 1 }) : undefined}
            />
          ))}
        </div>
      )}
      <TrainingCalendar open={calendar} onClose={() => setCalendar(false)} onPick={goTo} />
    </div>
  );
}
