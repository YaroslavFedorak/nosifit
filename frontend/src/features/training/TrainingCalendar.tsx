import { useMemo } from "react";
import { useLastYearTraining, useTrainingHeatmap } from "../../api/queries";
import { wholeSets } from "../../domain/training";
import { useT } from "../../i18n";
import { levelFromScore, oldestDay } from "../../lib/format";
import { Button } from "../../ui/Button";
import { CalendarSheet, type CalendarDay } from "../../ui/Calendar";

/** The training days, at least a year back. The picked one opens to be corrected or filled in. */
export function TrainingCalendar({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (date: string) => void }) {
  const { t, tn } = useT();
  const recent = useTrainingHeatmap(open).data;
  const lastYear = useLastYearTraining(open).data;
  const oldest = oldestDay();
  const days = useMemo<CalendarDay[]>(
    () =>
      [...(lastYear ?? []), ...(recent ?? [])].map((day) => ({
        date: day.date,
        level: levelFromScore(day.intensity_percent),
        note: day.hard_sets > 0 ? tn("count.sets", wholeSets(day.hard_sets)) : undefined,
      })),
    [lastYear, recent, tn],
  );

  return (
    <CalendarSheet
      open={open}
      onClose={onClose}
      title={t("cal.title")}
      tone="training"
      days={days}
      from={oldest}
      detail={(picked) => {
        const note = days.find((day) => day.date === picked)?.note;
        return (
          <div className="flex min-h-control items-center justify-between gap-3">
            <p className="text-sm text-muted">{note ?? t("cal.none")}</p>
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
