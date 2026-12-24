import { useState } from "react";
import { useNutritionStats } from "../../api/queries";
import { useT } from "../../i18n";
import { capitalize, dateText, num, parseDay } from "../../lib/format";
import { LineChart } from "../../ui/Chart";
import { Chips, type Option } from "../../ui/Choice";
import { Empty, ErrorNote, Skeleton } from "../../ui/Feedback";
import { Stat } from "../../ui/Layout";
import { Sheet } from "../../ui/Sheet";

type Span = "30" | "90" | "365" | "all";

const LISTED = 10;

/** Body weight over a month, three months, a year or all time, and the latest weighings. */
export function WeightHistorySheet({ initial, onClose }: { initial: Span; onClose: () => void }) {
  const { t, locale } = useT();
  const [span, setSpan] = useState<Span>(initial);
  const stats = useNutritionStats(span === "all" ? span : Number(span));
  const options: Option<Span>[] = [
    { id: "30", label: t("steps.span.month") },
    { id: "90", label: t("weight.span.quarter") },
    { id: "365", label: t("steps.span.year") },
    { id: "all", label: t("weight.span.all") },
  ];
  const weight = stats.data?.weight;
  const points = weight ? weight.values.map((value, index) => ({ date: weight.dates[index] ?? "", value })) : [];
  const first = points[0];
  const last = points[points.length - 1];
  const change = first && last ? Math.round((last.value - first.value) * 10) / 10 : 0;

  const dayText = (iso: string, options: Intl.DateTimeFormatOptions) => {
    const date = parseDay(iso);
    const thisYear = date.getFullYear() === new Date().getFullYear();
    return dateText(locale, date, thisYear ? options : { ...options, year: "numeric" });
  };

  return (
    <Sheet open tone="nutrition" onClose={onClose} title={t("weight.history")}>
      <Chips options={options} value={span} onChange={setSpan} label={t("steps.span.label")} className="mb-4" />
      {stats.isError ? (
        <ErrorNote onRetry={() => void stats.refetch()} />
      ) : !weight ? (
        <Skeleton className="h-56" />
      ) : !first || !last ? (
        <Empty title={t("weight.historyEmpty")} />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <Stat value={num(last.value)} unit={t("unit.kg")} label={t("weight.latest")} />
            {points.length > 1 && <Stat value={`${change > 0 ? "+" : ""}${num(change)}`} unit={t("unit.kg")} label={t("weight.change")} />}
          </div>
          {points.length > 1 && (
            <LineChart
              points={points}
              label={t("weight.chart")}
              format={(value) => num(value)}
              formatDate={(date) => dayText(date, { day: "numeric", month: "short" })}
            />
          )}
          <ul className="divide-y divide-rule border-t border-rule">
            {points
              .slice(-LISTED)
              .reverse()
              .map((point) => (
                <li key={point.date} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
                  <span className="text-ink-2">{capitalize(dayText(point.date, { weekday: "long", day: "numeric", month: "long" }))}</span>
                  <span className="figure font-normal">
                    {num(point.value)} {t("unit.kg")}
                  </span>
                </li>
              ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
}
