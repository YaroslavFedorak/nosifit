import { useMemo } from "react";
import { useSaveReminder } from "../../api/mutations";
import { useReminders } from "../../api/queries";
import type { ReminderSettings } from "../../api/types";
import { useT } from "../../i18n";
import { cn } from "../../lib/cn";
import { weekdayNames } from "../../lib/format";
import { Switch } from "../../ui/Choice";
import { Skeleton } from "../../ui/Feedback";
import { TextField } from "../../ui/Field";
import { Section } from "../../ui/Layout";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The weigh-in reminder: the Telegram bot sends it on the chosen days. Every change is saved at once. */
export function RemindersSection() {
  const { t, locale } = useT();
  const query = useReminders();
  const save = useSaveReminder();
  const names = useMemo(() => weekdayNames(locale), [locale]);
  const data = query.data;

  if (query.isError) return null;
  if (!data) return <Skeleton className="h-24" />;

  const settings = data.weigh_in;
  const update = (patch: Partial<ReminderSettings>) => save.mutate({ ...settings, ...patch });
  const toggleDay = (day: number) => {
    const days = settings.days.includes(day) ? settings.days.filter((d) => d !== day) : [...settings.days, day].sort((a, b) => a - b);
    // A reminder that is on keeps at least one day.
    if (days.length) update({ days });
  };

  return (
    <Section title={t("reminders.title")} note={t("reminders.note")} tone="nutrition">
      <div className="space-y-4 rounded-card bg-paper-2 px-4 py-2">
        <Switch
          checked={settings.enabled}
          disabled={!data.telegram && !settings.enabled}
          onChange={(enabled) => update({ enabled, days: settings.days.length ? settings.days : [0, 1, 2, 3, 4, 5, 6] })}
          label={t("reminders.weighIn")}
          hint={t(data.telegram ? "reminders.weighInHint" : "reminders.needTelegram")}
        />
        {settings.enabled && (
          <div className="space-y-4 border-t border-rule pb-3 pt-4">
            <TextField
              label={t("reminders.time")}
              type="time"
              defaultValue={settings.time}
              key={settings.time}
              onBlur={(event) => TIME_RE.test(event.target.value) && event.target.value !== settings.time && update({ time: event.target.value })}
              className="max-w-40"
            />
            <div>
              <p className="mb-2 text-sm font-medium">{t("reminders.days")}</p>
              <div className="grid grid-cols-7 gap-1.5">
                {names.map((name, day) => {
                  const on = settings.days.includes(day);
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
    </Section>
  );
}
