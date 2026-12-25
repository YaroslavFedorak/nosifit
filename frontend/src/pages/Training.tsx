import { useState } from "react";
import { useSearchParams } from "react-router";
import { useAccount } from "../api/queries";
import { Page } from "../app/Page";
import { HistoryTab } from "../features/training/HistoryTab";
import { PlanTab } from "../features/training/PlanTab";
import { SportPicker } from "../features/training/SportPicker";
import { GYM_SPORTS, SportTab } from "../features/training/SportTab";
import { TodayTab } from "../features/training/TodayTab";
import { WorkoutDay } from "../features/training/WorkoutDay";
import { useT } from "../i18n";
import type { TKey } from "../i18n/en";
import { dayParam } from "../lib/format";
import { Tabs, type Option } from "../ui/Choice";

const FIXED = ["today", "plan", "history"];
const ADD = "add-sport";

export default function Training() {
  const { t } = useT();
  const [params, setParams] = useSearchParams();
  const account = useAccount();
  const [picking, setPicking] = useState(false);

  const chosen = account.data?.profile.sports ?? [];
  const sports = chosen.filter((sport) => !GYM_SPORTS.includes(sport));
  const requested = params.get("tab") ?? "today";
  const tab = FIXED.includes(requested) || sports.includes(requested) ? requested : "today";
  const day = dayParam(params.get("day"));

  const go = (id: string) => setParams(id === "today" ? {} : { tab: id }, { replace: true });

  const options: Option<string>[] = [
    { id: "today", label: t("training.tab.today") },
    { id: "plan", label: t("training.tab.plan") },
    { id: "history", label: t("training.tab.history") },
    ...sports.map((sport) => ({ id: sport, label: t(`sport.${sport}` as TKey) })),
    { id: ADD, label: t(sports.length ? "training.sport.edit" : "training.sport.add") },
  ];

  return (
    <Page title={t("nav.training")} tone="training">
      <Tabs options={options} value={tab} label={t("training.tabs")} onChange={(id) => (id === ADD ? setPicking(true) : go(id))} className="mb-6" />
      <div role="tabpanel">
        {tab === "today" ? (
          <TodayTab openPicker={params.get("sheet") === "exercise"} />
        ) : tab === "plan" ? (
          <PlanTab />
        ) : tab === "history" ? (
          day ? <WorkoutDay date={day} /> : <HistoryTab />
        ) : (
          <SportTab key={tab} sport={tab} />
        )}
      </div>
      <SportPicker
        open={picking}
        chosen={chosen}
        onClose={() => setPicking(false)}
        onSaved={(added) => {
          if (added && !GYM_SPORTS.includes(added)) go(added);
        }}
      />
    </Page>
  );
}
