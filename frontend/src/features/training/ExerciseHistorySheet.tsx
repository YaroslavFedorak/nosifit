import { useExerciseHistory } from "../../api/queries";
import type { SetEntry } from "../../api/types";
import { useT } from "../../i18n";
import { dateText, longDay, num, parseDay } from "../../lib/format";
import { LineChart } from "../../ui/Chart";
import { Empty, ErrorNote, OutdatedNote, SkeletonRows } from "../../ui/Feedback";
import { Stat } from "../../ui/Layout";
import { Sheet } from "../../ui/Sheet";
import { entriesLabel, setLabel } from "./useWorkout";

/** How one exercise went over time: the best set of each day and every day's sets. */
export function ExerciseHistorySheet({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const { t, locale } = useT();
  const history = useExerciseHistory(id);
  const data = history.data;
  const timed = data?.exercise.measurement_type === "duration";
  const loaded = data?.days.some((day) => (day.best?.load ?? 0) > 0) ?? false;
  const unit = loaded ? t("unit.kg") : timed ? t("unit.s") : t("unit.reps");
  const measure = (entry: SetEntry): number => (loaded ? entry.load : timed ? entry.duration_sec : entry.reps) ?? 0;
  const points = (data?.days ?? [])
    .flatMap((day) => (day.best ? [{ date: day.date, value: measure(day.best) }] : []))
    .reverse();

  return (
    <Sheet open tone="training" onClose={onClose} title={name}>
      <OutdatedNote of={[history]} className="mb-5" />
      {history.isLoadingError ? (
        <ErrorNote onRetry={() => void history.refetch()} />
      ) : !data ? (
        <SkeletonRows rows={4} />
      ) : data.days.length === 0 ? (
        <Empty title={t("exhist.empty")} />
      ) : (
        <div className="space-y-5">
          {data.best && <Stat value={setLabel(data.best, timed, t)} label={t("exhist.best")} />}
          {points.length > 1 && (
            <div>
              <p className="mb-2 text-sm text-muted">{t("exhist.chart", { unit })}</p>
              <LineChart
                points={points}
                label={t("exhist.chart", { unit })}
                format={(value) => num(value)}
                formatDate={(date) => dateText(locale, parseDay(date), { day: "numeric", month: "short" })}
              />
            </div>
          )}
          <ul className="divide-y divide-rule border-t border-rule">
            {data.days.map((day) => (
              <li key={day.date} className="py-2.5">
                <p className="text-sm text-muted">{longDay(locale, parseDay(day.date))}</p>
                <p className="figure mt-0.5 text-sm font-normal">{entriesLabel(day.set_entries, timed, t)}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
}
