import { useState } from "react";
import { useSetWeight } from "../../api/mutations";
import { useNutritionStats, useWeight } from "../../api/queries";
import { useT } from "../../i18n";
import { addDays, dateText, isoDay, num, parseDay } from "../../lib/format";
import { toast } from "../../lib/toast";
import { Button } from "../../ui/Button";
import { TextField } from "../../ui/Field";
import { Sheet } from "../../ui/Sheet";
import { WeightField, parseKg } from "./WeightField";

/** The server takes a missed day up to this many days back. */
const OLDEST_DAYS = 365;

/**
 * Body weight for today or a day that was missed. It starts from the weighing
 * of that day or the last one before it, so a small change is two taps.
 */
export function WeightSheet({ onClose }: { onClose: () => void }) {
  const { t, locale } = useT();
  const today = isoDay();
  const oldest = isoDay(addDays(new Date(), -OLDEST_DAYS));
  const [date, setDate] = useState(today);
  const [typed, setTyped] = useState<string | null>(null);
  const isToday = date === today;
  const allowed = date >= oldest && date <= today;
  const current = useWeight().data?.weight;
  const past = useNutritionStats("all", allowed && !isToday).data?.weight;
  const save = useSetWeight();

  // Weighings run from the oldest, so this is the last one up to the picked day.
  const last = past ? past.dates.filter((day) => day <= date).length - 1 : -1;
  const saved = !isToday && past?.dates[last] === date ? past.values[last] : undefined;
  const start = isToday ? current : past && (past.values[last] ?? current);
  const value = typed ?? (start == null ? "" : num(start, 2));
  const kg = parseKg(value);

  const submit = () => {
    if (kg === null || !allowed) return;
    save.mutate(
      { kg, date: isToday ? undefined : date },
      {
        onSuccess: () => {
          if (!isToday) toast(t("weight.savedFor", { day: dateText(locale, parseDay(date), { day: "numeric", month: "long" }) }));
          onClose();
        },
      },
    );
  };

  return (
    <Sheet
      open
      tone="nutrition"
      onClose={onClose}
      title={t("weight.title")}
      footer={
        <Button variant="primary" size="lg" block disabled={kg === null || !allowed} busy={save.isPending} onClick={submit}>
          {t("common.save")}
        </Button>
      }
    >
      <div className="grid gap-4">
        <TextField
          label={t("steps.date")}
          type="date"
          value={date}
          min={oldest}
          max={today}
          onChange={(event) => setDate(event.target.value)}
          error={allowed ? null : t("weight.dateError")}
        />
        <WeightField value={value} onChange={setTyped} />
        <p className="text-sm text-muted">{saved != null ? t("weight.hintSaved", { n: num(saved, 2) }) : t("weight.hint")}</p>
      </div>
    </Sheet>
  );
}
