import { useState } from "react";
import { useDeleteWeight, useSetWeight } from "../../api/mutations";
import { useNutritionStats } from "../../api/queries";
import { useT } from "../../i18n";
import { capitalize, dateText, num, parseDay } from "../../lib/format";
import { Button } from "../../ui/Button";
import { LineChart } from "../../ui/Chart";
import { Chips, type Option } from "../../ui/Choice";
import { Empty, ErrorNote, OutdatedNote, Skeleton } from "../../ui/Feedback";
import { Row, Stat } from "../../ui/Layout";
import { Sheet } from "../../ui/Sheet";
import { WeightField, parseKg } from "./WeightField";

type Span = "30" | "90" | "365" | "all";

interface Weighing {
  date: string;
  value: number;
}

const LISTED = 10;

/** Changes the weight of a past weighing, or removes it. */
function WeighingForm({ weighing, onDone }: { weighing: Weighing; onDone: () => void }) {
  const { t } = useT();
  const save = useSetWeight();
  const remove = useDeleteWeight();
  const [value, setValue] = useState(num(weighing.value, 2));
  const kg = parseKg(value);
  const busy = save.isPending || remove.isPending;

  return (
    <div className="space-y-4">
      <WeightField value={value} onChange={setValue} />
      <div className="flex gap-2">
        <Button variant="danger" size="lg" disabled={busy} onClick={() => remove.mutate(weighing.date, { onSuccess: onDone })}>
          {t("common.remove")}
        </Button>
        <Button
          variant="primary"
          size="lg"
          className="flex-1"
          disabled={kg === null || busy}
          busy={save.isPending}
          onClick={() => kg !== null && save.mutate({ kg, date: weighing.date }, { onSuccess: onDone })}
        >
          {t("common.save")}
        </Button>
      </div>
    </div>
  );
}

/** Body weight over a month, three months, a year or all time. Each weighing opens to be corrected or removed. */
export function WeightHistorySheet({ initial, onClose }: { initial: Span; onClose: () => void }) {
  const { t, locale } = useT();
  const [span, setSpan] = useState<Span>(initial);
  const [all, setAll] = useState(false);
  const [picked, setPicked] = useState<Weighing | null>(null);
  const [editing, setEditing] = useState(false);
  const stats = useNutritionStats(span === "all" ? span : Number(span));
  const options: Option<Span>[] = [
    { id: "30", label: t("steps.span.month") },
    { id: "90", label: t("weight.span.quarter") },
    { id: "365", label: t("steps.span.year") },
    { id: "all", label: t("weight.span.all") },
  ];
  const weight = stats.data?.weight;
  const points: Weighing[] = weight ? weight.values.map((value, index) => ({ date: weight.dates[index] ?? "", value })) : [];
  const first = points[0];
  const last = points[points.length - 1];
  const change = first && last ? Math.round((last.value - first.value) * 10) / 10 : 0;

  const dayText = (iso: string, options: Intl.DateTimeFormatOptions) => {
    const date = parseDay(iso);
    const thisYear = date.getFullYear() === new Date().getFullYear();
    return dateText(locale, date, thisYear ? options : { ...options, year: "numeric" });
  };

  const toList = () => setEditing(false);
  const pick = (weighing: Weighing) => {
    setPicked(weighing);
    setEditing(true);
  };
  const changeSpan = (next: Span) => {
    setSpan(next);
    setAll(false);
    setPicked(null);
  };
  // Back from the form the focus returns to the picked weighing or, once it is removed, to the one before.
  const returnTo = picked && (points.findLast((point) => point.date <= picked.date) ?? first)?.date;

  if (editing && picked) {
    return (
      <Sheet open tone="nutrition" onClose={onClose} onBack={toList} title={dayText(picked.date, { day: "numeric", month: "long" })}>
        <WeighingForm weighing={picked} onDone={toList} />
      </Sheet>
    );
  }

  return (
    <Sheet open tone="nutrition" onClose={onClose} title={t("weight.history")}>
      <Chips options={options} value={span} onChange={changeSpan} label={t("steps.span.label")} className="mb-4" />
      <OutdatedNote of={[stats]} className="mb-5" />
      {stats.isLoadingError ? (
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
          <ul className="-mx-4 divide-y divide-rule border-y border-rule">
            {points
              .slice(all ? 0 : -LISTED)
              .reverse()
              .map((point) => (
                <li key={point.date}>
                  <Row
                    title={capitalize(dayText(point.date, { weekday: "long", day: "numeric", month: "long" }))}
                    trailing={`${num(point.value)} ${t("unit.kg")}`}
                    chevron
                    autoFocus={point.date === returnTo}
                    onClick={() => pick(point)}
                  />
                </li>
              ))}
          </ul>
          {!all && points.length > LISTED && (
            <Button variant="quiet" block onClick={() => setAll(true)}>
              {t("common.all", { n: points.length })}
            </Button>
          )}
        </div>
      )}
    </Sheet>
  );
}
