import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { useNutritionStats } from "../../api/queries";
import { useT } from "../../i18n";
import type { TKey } from "../../i18n/en";
import { num } from "../../lib/format";
import { Sparkline } from "../../ui/Chart";
import { WeightHistorySheet } from "./WeightHistorySheet";

const DAYS = 30;

const TREND: Record<string, TKey> = {
  stable: "weight.trend.stable",
  increasing: "weight.trend.up",
  decreasing: "weight.trend.down",
};

/** Where the weight is heading over the last month. Opens the full history, so it is there from the first weighing on, however old. */
export function WeightTrend() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const stats = useNutritionStats(DAYS);
  const data = stats.data;
  // Deleting weighings in the open history must not close it.
  if (!data || (data.weight.total === 0 && !open)) return null;

  const trend = TREND[data.weight_trend];
  const change = data.weight_trend_detail?.change_kg;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-4 rounded-card bg-paper-2 p-4 text-left transition-colors duration-150 hover:bg-paper-3"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{t("weight.history")}</span>
          <span className="mt-0.5 block text-sm text-muted">
            {trend ? t(trend) : t("weight.trend.wait")}
            {change ? `, ${change > 0 ? "+" : ""}${num(change)} ${t("unit.kg")}` : ""}
          </span>
        </span>
        <Sparkline values={data.weight.values} label={t("weight.chart")} tone="nutrition" />
        <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
      </button>
      {open && <WeightHistorySheet initial={data.weight.values.length > 1 ? "30" : "all"} onClose={() => setOpen(false)} />}
    </>
  );
}
