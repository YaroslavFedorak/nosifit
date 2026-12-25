import { Pencil, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useSaveStepsGoal } from "../api/mutations";
import { useAccount, useSteps } from "../api/queries";
import type { StepsRange } from "../api/types";
import { Page } from "../app/Page";
import { useLog } from "../features/log/LogProvider";
import { useT, type I18n } from "../i18n";
import { addDays, capitalize, dateText, isoDay, longDay, num, parseDay, weekdayLetter } from "../lib/format";
import { Button } from "../ui/Button";
import { Bars, type BarDatum } from "../ui/Chart";
import { Chips, type Option } from "../ui/Choice";
import { DotNumber } from "../ui/DotNumber";
import { Empty, ErrorNote, OutdatedNote, Skeleton } from "../ui/Feedback";
import { Stepper, TextField } from "../ui/Field";
import { Panel, Section, Stat } from "../ui/Layout";
import { Sheet } from "../ui/Sheet";

type Span = "week" | "month" | "year" | "custom";

const GOAL_RANGE = [1000, 50000] as const;
/** Up to this many days a custom range shows one bar a day, beyond it one a week. */
const DAILY_LIMIT = 62;

function rangeOf(span: Span, custom: { from: string; to: string }): { from: string; to: string } {
  const today = new Date();
  if (span === "custom") return custom;
  const back = span === "week" ? 6 : span === "month" ? 29 : 364;
  return { from: isoDay(addDays(today, -back)), to: isoDay(today) };
}

const average = (values: number[]): number | null => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);

/**
 * The bars of a range: one a day for short ranges; for longer ones the
 * average of the logged days of each week or month. A slot with no logged
 * day has no bar.
 */
function barsFor(data: StepsRange, span: Span, { t, tn, locale }: I18n, openDay: (date: string) => void): { bars: BarDatum[]; perDay: boolean; pick?: (key: string) => void } {
  const byDate = new Map(data.days.map((day) => [day.date, day.steps]));
  const start = parseDay(data.from);
  const end = parseDay(data.to);
  const length = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  const today = isoDay();

  if (span === "year") {
    const months = new Map<string, number[]>();
    for (const day of data.days) {
      const key = day.date.slice(0, 7);
      months.set(key, [...(months.get(key) ?? []), day.steps]);
    }
    const bars: BarDatum[] = [];
    for (let i = 11; i >= 0; i--) {
      const month = new Date(end.getFullYear(), end.getMonth() - i, 1);
      const key = isoDay(month).slice(0, 7);
      const value = average(months.get(key) ?? []);
      const name = capitalize(dateText(locale, month, { month: "short" }));
      bars.push({
        key,
        // Every other month: twelve names do not fit a phone.
        label: i % 2 === 0 ? name.slice(0, 3) : "",
        value,
        title: `${capitalize(dateText(locale, month, { month: "long", year: "numeric" }))}: ${value == null ? t("cal.none") : t("steps.avgValue", { n: num(value, 0) })}`,
        current: i === 0,
      });
    }
    return { bars, perDay: false };
  }

  if (length > DAILY_LIMIT) {
    const bars: BarDatum[] = [];
    for (let offset = 0; offset < length; offset += 7) {
      const first = addDays(start, offset);
      const values: number[] = [];
      for (let d = 0; d < 7 && offset + d < length; d++) {
        const value = byDate.get(isoDay(addDays(first, d)));
        if (value != null) values.push(value);
      }
      const value = average(values);
      const label = dateText(locale, first, { day: "numeric", month: "numeric" });
      bars.push({ key: isoDay(first), label, value, title: `${label}: ${value == null ? t("cal.none") : t("steps.avgValue", { n: num(value, 0) })}` });
    }
    return { bars, perDay: false };
  }

  const bars: BarDatum[] = [];
  for (let d = 0; d < length; d++) {
    const date = addDays(start, d);
    const key = isoDay(date);
    const value = byDate.get(key) ?? null;
    // A month of bars leaves room for a label on every fifth day only.
    const label = length <= 7 ? weekdayLetter(locale, date) : d % 5 === 0 ? String(date.getDate()) : "";
    bars.push({
      key,
      label,
      value,
      title: `${longDay(locale, date)}: ${value == null ? t("cal.none") : tn("count.steps", value)}`,
      current: key === today,
    });
  }
  return { bars, perDay: true, pick: (key) => key <= today && openDay(key) };
}

function GoalSheet({ goal, onClose }: { goal: number | null; onClose: () => void }) {
  const { t } = useT();
  const save = useSaveStepsGoal();
  const [value, setValue] = useState(String(goal ?? 8000));
  const parsed = Number.parseInt(value, 10);
  const valid = Number.isInteger(parsed) && parsed >= GOAL_RANGE[0] && parsed <= GOAL_RANGE[1];
  return (
    <Sheet
      open
      tone="warn"
      onClose={onClose}
      title={t("steps.goalTitle")}
      footer={
        <Button variant="primary" size="lg" block disabled={!valid} busy={save.isPending} onClick={() => valid && save.mutate(parsed, { onSuccess: onClose })}>
          {t("common.save")}
        </Button>
      }
    >
      <Stepper label={t("steps.goalField")} value={value} onChange={(next) => setValue(next.replace(/\D/g, ""))} step={500} min={GOAL_RANGE[0]} max={GOAL_RANGE[1]} autoFocus />
      <p className="mt-3 text-sm text-muted">{t("steps.goalHint")}</p>
    </Sheet>
  );
}

export default function Steps() {
  const i18n = useT();
  const { t, tn } = i18n;
  const log = useLog();
  const account = useAccount();
  const [span, setSpan] = useState<Span>("week");
  const [custom, setCustom] = useState(() => ({ from: isoDay(addDays(new Date(), -13)), to: isoDay() }));
  const [editingGoal, setEditingGoal] = useState(false);
  const range = rangeOf(span, custom);
  const customValid = custom.from <= custom.to && custom.to <= isoDay();
  const query = useSteps(range.from, range.to, span !== "custom" || customValid);

  const options: Option<Span>[] = [
    { id: "week", label: t("steps.span.week") },
    { id: "month", label: t("steps.span.month") },
    { id: "year", label: t("steps.span.year") },
    { id: "custom", label: t("steps.span.custom") },
  ];

  const data = query.data;
  const chart = useMemo(
    () => (data ? barsFor(data, span, i18n, (date) => log.open({ kind: "steps", date })) : null),
    [data, span, i18n, log],
  );
  const goal = data?.goal ?? account.data?.profile.steps_goal ?? null;

  return (
    <Page
      title={t("steps.title")}
      tone="warn"
      action={
        <Button variant="primary" icon={<Plus size={18} />} onClick={() => log.open({ kind: "steps" })}>
          {t("steps.log")}
        </Button>
      }
    >
      <div className="grid gap-8">
        <Panel className="flex items-center justify-between gap-4">
          <Stat value={goal ? num(goal, 0) : "—"} label={t("steps.goal")} />
          <Button variant="secondary" icon={<Pencil size={16} />} onClick={() => setEditingGoal(true)}>
            {t(goal ? "steps.goalEdit" : "steps.goalSet")}
          </Button>
        </Panel>

        <Section>
          <Chips options={options} value={span} onChange={setSpan} label={t("steps.span.label")} className="mb-4" />
          {span === "custom" && (
            <div className="mb-4 grid grid-cols-2 gap-3">
              <TextField label={t("steps.from")} type="date" value={custom.from} max={custom.to} onChange={(event) => setCustom((c) => ({ ...c, from: event.target.value }))} />
              <TextField
                label={t("steps.to")}
                type="date"
                value={custom.to}
                min={custom.from}
                max={isoDay()}
                onChange={(event) => setCustom((c) => ({ ...c, to: event.target.value }))}
                error={customValid ? null : t("steps.rangeError")}
              />
            </div>
          )}

          <OutdatedNote of={[query]} className="mb-4" />
          {query.isLoadingError ? (
            <ErrorNote onRetry={() => query.refetch()} />
          ) : !data || !chart ? (
            <Skeleton className="h-56" />
          ) : data.days_logged === 0 ? (
            <Empty title={t("steps.emptyTitle")} text={t("steps.emptyText")} />
          ) : (
            <Panel className="grid gap-6">
              {data.average != null && (
                <div>
                  <DotNumber value={num(data.average, 0)} height={48} />
                  <p className="mt-2 text-sm text-muted">{t("steps.average")}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-x-6 gap-y-5 tab:grid-cols-3">
                <Stat value={num(data.total, 0)} label={t("steps.total")} />
                <Stat value={goal ? `${data.days_at_goal}/${data.days_logged}` : tn("count.days", data.days_logged)} label={t(goal ? "steps.atGoal" : "steps.logged")} />
                <Stat value={data.best ? num(data.best.steps, 0) : "—"} label={t("steps.bestNone")} />
              </div>
              <div>
                <p className="mb-2 text-sm text-muted">{t(chart.perDay ? "steps.chartDaily" : "steps.chartAverage")}</p>
                <Bars data={chart.bars} goal={goal} label={t("steps.title")} onPick={chart.pick} />
                {chart.perDay && <p className="mt-2 text-xs text-muted">{t("steps.tapHint")}</p>}
              </div>
            </Panel>
          )}
        </Section>
      </div>

      {editingGoal && <GoalSheet goal={goal} onClose={() => setEditingGoal(false)} />}
    </Page>
  );
}
