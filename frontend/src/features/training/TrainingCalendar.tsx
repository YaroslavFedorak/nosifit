import { useMemo } from "react";
import { useLastYearTraining, useTrainingHeatmap } from "../../api/queries";
import { useT } from "../../i18n";
import { levelFromScore, oldestDay } from "../../lib/format";
import { Button } from "../../ui/Button";
import { CalendarSheet, type CalendarDay } from "../../ui/Calendar";

/** The training days, at least a year back. The picked one opens to be corrected or filled in. */
export function TrainingCalendar({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (date: string) => void }) {
  const { t, tn } = useT();
  const recent = useTrainingHeatmap(open);
  const lastYear = useLastYearTraining(open);
  const oldest = oldestDay();
  const days = useMemo<CalendarDay[]>(
    () =>
      [...(lastYear.data ?? []), ...(recent.data ?? [])].map((day) => ({
        date: day.date,
        // Stretching has no intensity, but its day is marked too.
        level: day.sets > 0 ? Math.max(1, levelFromScore(day.intensity_percent)) : 0,
        note: day.sets > 0 ? tn("count.sets", day.sets) : undefined,
      })),
    [lastYear.data, recent.data, tn],
  );

  return (
    <CalendarSheet
      open={open}
      onClose={onClose}
      title={t("cal.title")}
      tone="training"
      days={days}
      from={oldest}
      reads={[recent, lastYear]}
      detail={(picked, none) => {
        const note = days.find((day) => day.date === picked)?.note;
        return (
          <div className="flex min-h-control items-center justify-between gap-3">
            <p className="text-sm text-muted">{note ?? none}</p>
            {(note || picked >= oldest) && (
              <Button
                onClick={() => {
                  onClose();
                  onPick(picked);
                }}
              >
                {t("food.day.open")}
              </Button>
            )}
          </div>
        );
      }}
    />
  );
}
