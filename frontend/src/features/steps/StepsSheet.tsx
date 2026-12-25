import { useState } from "react";
import { useSetSteps } from "../../api/mutations";
import { useSteps } from "../../api/queries";
import { useT } from "../../i18n";
import { isoDay } from "../../lib/format";
import { toast } from "../../lib/toast";
import { Button } from "../../ui/Button";
import { Stepper, TextField } from "../../ui/Field";
import { Sheet } from "../../ui/Sheet";

export const MAX_STEPS = 100_000;

/** One day's steps. It opens on the day's saved value, so a correction is a tap or two. */
export function StepsSheet({ date: initialDate, onClose }: { date?: string; onClose: () => void }) {
  const { t } = useT();
  const today = isoDay();
  const [date, setDate] = useState(initialDate ?? today);
  const saved = useSteps(date, date);
  const known = saved.data?.from === date ? (saved.data.days[0]?.steps ?? null) : undefined;
  const [typed, setTyped] = useState<string | null>(null);
  const value = typed ?? (known != null ? String(known) : "");
  const save = useSetSteps();

  const steps = Number.parseInt(value, 10);
  const valid = value === "" ? known != null : Number.isInteger(steps) && steps >= 0 && steps <= MAX_STEPS;

  const submit = () => {
    if (!valid || date > today) return;
    save.mutate(
      { date, steps: value === "" ? 0 : steps },
      {
        onSuccess: () => {
          toast(t(value === "" || steps === 0 ? "steps.cleared" : "steps.saved"));
          onClose();
        },
      },
    );
  };

  return (
    <Sheet
      open
      tone="warn"
      onClose={onClose}
      title={t("steps.logTitle")}
      footer={
        <Button variant="primary" size="lg" block disabled={!valid} busy={save.isPending} onClick={submit}>
          {t("common.save")}
        </Button>
      }
    >
      <div className="grid gap-4">
        <TextField
          label={t("steps.date")}
          type="date"
          value={date}
          max={today}
          onChange={(event) => {
            setDate(event.target.value);
            // A typed number stays. An emptied field would delete the steps of the new day.
            setTyped((current) => current || null);
          }}
        />
        <Stepper label={t("steps.field")} value={value} onChange={(next) => setTyped(next.replace(/\D/g, ""))} step={500} min={0} max={MAX_STEPS} autoFocus />
        <p className="text-sm text-muted">{t(known != null ? "steps.hintSaved" : "steps.hint")}</p>
      </div>
    </Sheet>
  );
}
