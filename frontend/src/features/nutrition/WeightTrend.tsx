import { useNutritionStats } from "../../api/queries";
import { useT } from "../../i18n";
import type { TKey } from "../../i18n/en";
import { num } from "../../lib/format";
import { Sparkline } from "../../ui/Chart";

const DAYS = 7;

const TREND: Record<string, TKey> = {
  stable: "weight.trend.stable",
  increasing: "weight.trend.up",
  decreasing: "weight.trend.down",
};

/** Where the weight is heading. Shown once there are two weighings in the last seven days. */
export function WeightTrend() {
  const { t } = useT();
  const stats = useNutritionStats(DAYS);
  const data = stats.data;
  if (!data || data.weight.values.length < 2) return null;

  const trend = TREND[data.weight_trend];
  const change = data.weight_trend_detail?.change_kg;

  return (
    <div className="flex items-center justify-between gap-4 rounded-card bg-paper-2 p-4">
      <div className="min-w-0">
        <p className="font-medium">{t("weight.title")}</p>
        <p className="mt-0.5 text-sm text-muted">
          {trend ? t(trend) : t("weight.trend.wait")}
          {change ? `, ${change > 0 ? "+" : ""}${num(change)} ${t("unit.kg")}` : ""}
        </p>
      </div>
      <Sparkline values={data.weight.values} label={t("weight.chart")} tone="nutrition" />
    </div>
  );
}
