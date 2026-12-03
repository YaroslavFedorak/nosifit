import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { useSaveBigDays } from "../../api/mutations";
import { useWeekBudget } from "../../api/queries";
import type { WeekBudget as Budget } from "../../api/types";
import { useT } from "../../i18n";
import { isoDay, longDay, num, parseDay, weekdayLetter, weekdayNames } from "../../lib/format";
import { cn } from "../../lib/cn";
import { Button } from "../../ui/Button";
import { Bars, Progress, type BarDatum } from "../../ui/Chart";
import { DotNumber } from "../../ui/DotNumber";
import { Chips } from "../../ui/Choice";
import { Section } from "../../ui/Layout";
import { Sheet } from "../../ui/Sheet";

/** Mirror BIG_DAY_SHIFT and KCAL_FLOOR in backend/app/services/nutrition/budget_service.py. */
const BIG_DAY_SHIFT = 150;
const KCAL_FLOOR = 1200;

type Split = "even" | "more";

function SplitSheet({ budget, onClose }: { budget: Extract<Budget, { available: true }>; onClose: () => void }) {
  const { t, locale } = useT();
  const save = useSaveBigDays();
  const [split, setSplit] = useState<Split>(budget.big_days.length ? "more" : "even");
  const [days, setDays] = useState<number[]>(budget.big_days.length ? budget.big_days : [5]);
  const names = weekdayNames(locale);
  const daily = Math.round(budget.total / 7);
  const chosen = split === "more" ? days : [];
  const valid = split === "even" || (days.length > 0 && days.length < 7);
  const give = Math.min(BIG_DAY_SHIFT, Math.max(0, daily - KCAL_FLOOR));
  const big = days.length ? Math.round(daily + (give * (7 - days.length)) / days.length) : daily;

  const toggle = (day: number) => setDays((current) => (current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort((a, b) => a - b)));

  return (
    <Sheet
      open
      tone="nutrition"
      onClose={onClose}
      title={t("budget.splitTitle")}
      footer={
        <Button variant="primary" size="lg" block disabled={!valid} busy={save.isPending} onClick={() => valid && save.mutate(chosen, { onSuccess: onClose })}>
          {t("common.save")}
        </Button>
      }
    >
      <div className="grid gap-5">
        <Chips<Split>
          wrap
          label={t("budget.splitTitle")}
          value={split}
          onChange={setSplit}
          options={[
            { id: "even", label: t("budget.splitEven") },
            { id: "more", label: t("budget.splitMore") },
          ]}
        />
        {split === "even" ? (
          <p className="text-sm text-ink-2">{t("budget.evenText", { n: num(daily, 0) })}</p>
        ) : (
          <div className="grid gap-3">
            <p className="font-medium">{t("budget.whichDays")}</p>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: 7 }, (_, day) => {
                const on = days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(day)}
                    className={cn(
                      "press min-h-control rounded-control border text-sm font-medium",
                      on ? "border-tone bg-tone-soft text-ink" : "border-rule text-ink-2 hover:bg-paper-3",
                    )}
                  >
                    {names[day]}
                  </button>
                );
              })}
            </div>
            <p className="text-sm text-ink-2" aria-live="polite">
              {days.length === 0 || days.length === 7
                ? t("budget.pickDays")
                : t("budget.moreText", { big: num(big, 0), small: num(daily - give, 0) })}
            </p>
          </div>
        )}
      </div>
    </Sheet>
  );
}

/**
 * The week's calories as one budget: what is left of it, today's share
 * after the earlier days, and each day's intake. A day over its share is
 * paid back by the days ahead, so one big dinner does not ruin the week.
 */
export function WeekBudget({ onPick }: { onPick: (date: string) => void }) {
  const { t, locale } = useT();
  const query = useWeekBudget();
  const [editing, setEditing] = useState(false);
  const budget = query.data;
  if (!budget?.available) return null;

  const today = isoDay();
  const over = budget.left < 0;
  const shift = budget.today.target - budget.today.plan;
  const logged = budget.days.some((day) => day.eaten != null);
  const bars: BarDatum[] = budget.days.map((day) => {
    const date = parseDay(day.date);
    return {
      key: day.date,
      label: weekdayLetter(locale, date),
      value: day.eaten,
      title: `${longDay(locale, date)}: ${day.eaten == null ? t("food.day.none") : `${num(day.eaten, 0)} ${t("unit.kcal")}`}, ${t("budget.dayPlan", { n: num(day.plan, 0) })}`,
      current: day.date === today,
    };
  });

  return (
    <Section
      title={t("budget.title")}
      tone="nutrition"
      action={
        <Button variant="quiet" icon={<SlidersHorizontal size={16} aria-hidden="true" />} onClick={() => setEditing(true)}>
          {t("budget.split")}
        </Button>
      }
    >
      <div className="space-y-4 rounded-card bg-paper-2 p-4">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-muted">{t(over ? "budget.over" : "budget.left")}</p>
            <p className="mt-1.5 flex items-end gap-2">
              <DotNumber value={num(Math.abs(budget.left), 0)} height={32} tone={over ? "warn" : undefined} />
              <span className="text-sm text-muted">{t("unit.kcal")}</span>
            </p>
          </div>
          <p className="shrink-0 text-right text-sm text-muted">{t("budget.of", { n: num(budget.total, 0) })}</p>
        </div>
        <Progress value={(budget.total - budget.left) / budget.total} label={t("budget.title")} tone={over ? "warn" : "nutrition"} />
        <div>
          <p className="font-medium">{t("budget.today", { n: num(budget.today.target, 0) })}</p>
          {Math.abs(shift) >= 10 && (
            <p className="mt-0.5 text-sm text-muted">{t(shift < 0 ? "budget.less" : "budget.extra", { n: num(Math.abs(shift), 0) })}</p>
          )}
        </div>
        {logged && (
          <div className="border-t border-rule pt-4">
            <Bars data={bars} goal={Math.round(budget.total / 7)} label={t("budget.title")} tone="nutrition" onPick={(date) => date <= today && onPick(date)} />
          </div>
        )}
        {budget.unknown_days > 0 && <p className="text-xs text-muted">{t("budget.unknown")}</p>}
      </div>
      {editing && <SplitSheet budget={budget} onClose={() => setEditing(false)} />}
    </Section>
  );
}
