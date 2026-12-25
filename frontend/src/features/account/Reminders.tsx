import { useMemo } from "react";
import { useSaveReminder } from "../../api/mutations";
import { useReminders } from "../../api/queries";
import type { ReminderKind, ReminderSettings } from "../../api/types";
import { useT } from "../../i18n";
import { cn } from "../../lib/cn";
import { weekdayNames } from "../../lib/format";
import { Switch } from "../../ui/Choice";
import { OutdatedNote, Skeleton } from "../../ui/Feedback";
import { TextField } from "../../ui/Field";
import { Section } from "../../ui/Layout";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const CARD = "rounded-card bg-paper-2 px-4 py-2";
const DETAILS = "space-y-4 border-t border-rule pb-3 pt-4";

/** The messages the Telegram bot sends on a schedule. Every change is saved at once. */
export function RemindersSection() {
  const { t, locale } = useT();
  const query = useReminders();
  const save = useSaveReminder();
  const names = useMemo(() => weekdayNames(locale), [locale]);
  const data = query.data;

  if (query.isLoadingError) return null;
  if (!data) return <Skeleton className="h-24" />;

  const update = (kind: ReminderKind, patch: Partial<ReminderSettings>) => save.mutate({ kind, settings: { ...data[kind], ...patch } });
  const turn = (kind: ReminderKind, enabled: boolean) => update(kind, { enabled, days: data[kind].days.length ? data[kind].days : EVERY_DAY });
  const weighIn = data.weigh_in;
  const toggleDay = (day: number) => {
    const days = weighIn.days.includes(day) ? weighIn.days.filter((d) => d !== day) : [...weighIn.days, day].sort((a, b) => a - b);
    // A reminder that is on keeps at least one day.
    if (days.length) update("weigh_in", { days });
  };
  // On by default, yet nothing arrives until the bot can reach the person.
  const evening = data.telegram && data.evening.enabled;
  const weekly = data.telegram && data.weekly.enabled;

  return (
    <Section title={t("reminders.title")} note={t("reminders.note")} tone="nutrition">
      <div className="space-y-3">
        <OutdatedNote of={[query]} />
        <div className={CARD}>
          <Switch
            checked={weighIn.enabled}
            disabled={!data.telegram && !weighIn.enabled}
            onChange={(enabled) => turn("weigh_in", enabled)}
            label={t("reminders.weighIn")}
            hint={t(data.telegram ? "reminders.weighInHint" : "reminders.needTelegram")}
          />
          {weighIn.enabled && (
            <div className={DETAILS}>
              <TimeField label={t("reminders.time")} value={weighIn.time} onSave={(time) => update("weigh_in", { time })} />
              <div>
                <p className="mb-2 text-sm font-medium">{t("reminders.days")}</p>
                <div className="grid grid-cols-7 gap-1.5">
                  {names.map((name, day) => {
                    const on = weighIn.days.includes(day);
                    return (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleDay(day)}
                        className={cn(
                          "press min-h-control rounded-control border text-sm font-medium",
                          on ? "border-tone bg-tone-soft text-ink" : "border-rule text-ink-2 hover:bg-paper-3",
                        )}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className={CARD}>
          <Switch
            checked={evening}
            disabled={!data.telegram}
            onChange={(enabled) => turn("evening", enabled)}
            label={t("reminders.evening")}
            hint={t("reminders.eveningHint")}
          />
          {evening && (
            <div className={DETAILS}>
              <TimeField label={t("reminders.time")} value={data.evening.time} onSave={(time) => update("evening", { time })} />
            </div>
          )}
        </div>

        <div className={CARD}>
          <Switch
            checked={weekly}
            disabled={!data.telegram}
            onChange={(enabled) => turn("weekly", enabled)}
            label={t("reminders.weekly")}
            hint={t("reminders.weeklyHint")}
          />
        </div>
      </div>
    </Section>
  );
}

/** Saved when the field loses focus, so a half-typed time is never sent. */
function TimeField({ label, value, onSave }: { label: string; value: string; onSave: (time: string) => void }) {
  return (
    <TextField
      label={label}
      type="time"
      defaultValue={value}
      key={value}
      onBlur={(event) => TIME_RE.test(event.target.value) && event.target.value !== value && onSave(event.target.value)}
      className="max-w-40"
    />
  );
}
