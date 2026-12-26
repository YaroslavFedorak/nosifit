import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import type { Tone } from "../design/tokens";
import { useT } from "../i18n";
import { cn } from "../lib/cn";
import { addDays, capitalize, dateText, isoDay, longDay, parseDay } from "../lib/format";
import { IconButton } from "./Button";
import { ErrorNote } from "./Feedback";
import { Sheet } from "./Sheet";

export interface CalendarDay {
  date: string;
  /** 0 (nothing) to 4 (strongest). */
  level: number;
  note?: string;
}

const startOfMonth = (date: Date): Date => new Date(date.getFullYear(), date.getMonth(), 1);

/** One day at a time, with the calendar for anything further away. */
export function DaySwitcher({
  date,
  label,
  onChange,
  onCalendar,
}: {
  date: string;
  label: string;
  onChange: (date: string) => void;
  onCalendar: () => void;
}) {
  const { t } = useT();
  const move = (days: number) => onChange(isoDay(addDays(parseDay(date), days)));
  return (
    <div className="mb-4 flex items-center gap-1">
      <IconButton label={t("food.day.prev")} onClick={() => move(-1)}>
        <ChevronLeft size={20} />
      </IconButton>
      <p className="min-w-0 flex-1 text-center font-medium leading-[1.3] tab:flex-none tab:px-2" aria-live="polite">
        {label}
      </p>
      <IconButton label={t("food.day.next")} disabled={date >= isoDay()} onClick={() => move(1)}>
        <ChevronRight size={20} />
      </IconButton>
      <IconButton label={t("cal.open")} className="tab:ml-auto" onClick={onCalendar}>
        <CalendarDays size={20} />
      </IconButton>
    </div>
  );
}

/**
 * The full history one month at a time, with cells big enough to tap. The
 * day under the grid shows `detail` for the picked date when a page gives one.
 */
export function CalendarSheet({
  open,
  onClose,
  title,
  tone,
  days,
  reads,
  from,
  detail,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  tone?: Tone;
  days: CalendarDay[];
  /** The requests the days were read from. Until they have answered, a day without a record is not called empty. */
  reads: Array<{ isLoadingError: boolean; isLoading: boolean; refetch: () => unknown }>;
  /** The months go back at least to this day, whether or not it has a record. */
  from?: string;
  /** `none` is what to say about a day without a record. */
  detail?: (date: string, none: string | null) => ReactNode;
}) {
  const { t, locale } = useT();
  const today = isoDay();
  const byDate = useMemo(() => new Map(days.map((day) => [day.date, day])), [days]);
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState<string>(today);

  const earliest = useMemo(() => {
    const first = days
      .filter((day) => day.level > 0)
      .map((day) => day.date)
      .sort()[0];
    const start = from && (!first || from < first) ? from : first;
    return startOfMonth(start ? parseDay(start) : addDays(new Date(), -60));
  }, [days, from]);
  const latest = startOfMonth(new Date());

  const leading = (cursor.getDay() + 6) % 7;
  const length = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const cells: Array<string | null> = [
    ...Array<null>(leading).fill(null),
    ...Array.from({ length }, (_, index) => isoDay(new Date(cursor.getFullYear(), cursor.getMonth(), index + 1))),
  ];
  const weekdays = Array.from({ length: 7 }, (_, index) => capitalize(dateText(locale, new Date(2024, 0, 1 + index), { weekday: "short" })));
  const move = (delta: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1));
  const picked = byDate.get(selected);
  const failed = reads.filter((read) => read.isLoadingError);
  const none = failed.length > 0 || reads.some((read) => read.isLoading) ? null : t("cal.none");

  return (
    <Sheet open={open} tone={tone} onClose={onClose} title={title}>
      <div data-tone={tone} className="space-y-4">
        {failed.length > 0 && <ErrorNote onRetry={() => failed.forEach((read) => void read.refetch())} />}
        <div className="flex items-center justify-between">
          <IconButton label={t("cal.prev")} disabled={cursor <= earliest} onClick={() => move(-1)}>
            <ChevronLeft size={20} />
          </IconButton>
          <p className="font-medium">{capitalize(dateText(locale, cursor, { month: "long", year: "numeric" }))}</p>
          <IconButton label={t("cal.next")} disabled={cursor >= latest} onClick={() => move(1)}>
            <ChevronRight size={20} />
          </IconButton>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {weekdays.map((name) => (
            <span key={name} className="pb-1 text-xs text-muted" aria-hidden="true">
              {name}
            </span>
          ))}
          {cells.map((date, index) => {
            if (!date) return <span key={`blank-${index}`} />;
            const level = Math.min(4, Math.max(0, byDate.get(date)?.level ?? 0));
            const isSelected = date === selected;
            return (
              <button
                key={date}
                type="button"
                aria-pressed={isSelected}
                aria-label={longDay(locale, parseDay(date))}
                disabled={date > today}
                onClick={() => setSelected(date)}
                className={cn(
                  "figure relative grid aspect-square min-h-10 place-items-center rounded-control text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40",
                  `lv-${level}`,
                  level >= 3 ? "text-paper" : "text-ink",
                  isSelected && "outline-2 outline-offset-1 outline-ink",
                )}
              >
                {Number(date.slice(8))}
                {date === today && <span className="absolute bottom-1 h-0.5 w-3 rounded-pill bg-current" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <div aria-live="polite" className="border-t border-rule pt-3">
          <p className="font-medium">{longDay(locale, parseDay(selected))}</p>
          {detail ? <div className="mt-2">{detail(selected, none)}</div> : <p className="mt-0.5 text-sm text-muted">{picked?.note ?? none}</p>}
        </div>
      </div>
    </Sheet>
  );
}
