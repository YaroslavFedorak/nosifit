import { Plus, Trash2 } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { useAddSportActivity, useDeleteSportActivity } from "../../api/mutations";
import { useSportActivities } from "../../api/queries";
import type { SportActivity } from "../../api/types";
import { SportIcon } from "../../design/icons";
import { useT } from "../../i18n";
import type { TKey } from "../../i18n/en";
import { capitalize, dateText, isoDay, longDay, num, parseDay, parseDecimal, splitMinutes } from "../../lib/format";
import { toast } from "../../lib/toast";
import { Button, IconButton } from "../../ui/Button";
import { Bars } from "../../ui/Chart";
import { DotNumber } from "../../ui/DotNumber";
import { Empty, ErrorNote, OutdatedNote, Skeleton, SkeletonRows } from "../../ui/Feedback";
import { TextField } from "../../ui/Field";
import { Group, Panel, Row, Section, Stat } from "../../ui/Layout";
import { Sheet } from "../../ui/Sheet";
import { SPORT_TONE, type Sport } from "../onboarding/plan";

/** Gym training lives in the Today and Plan tabs; every other sport gets a tab of its own. */
export const GYM_SPORTS: readonly string[] = ["free", "strength"];

export const sportTone = (sport: string): CSSProperties =>
  ({ "--tone": `var(--color-${SPORT_TONE[sport as Sport] ?? "training"})` }) as CSSProperties;

export function SportBadge({ sport, large = false }: { sport: string; large?: boolean }) {
  return (
    <span style={sportTone(sport)} className={`grid shrink-0 place-items-center rounded-control bg-tone-soft text-tone ${large ? "size-14" : "size-10"}`}>
      <SportIcon sport={sport} size={large ? 40 : 30} />
    </span>
  );
}

function useDuration() {
  const { t } = useT();
  return (minutes: number): string => {
    const { h, m } = splitMinutes(minutes);
    if (!h) return `${m} ${t("unit.min")}`;
    return m ? `${h} ${t("unit.h")} ${m} ${t("unit.min")}` : `${h} ${t("unit.h")}`;
  };
}

function LogSheet({ sport, hasDistance, open, onClose }: { sport: string; hasDistance: boolean; open: boolean; onClose: () => void }) {
  const { t } = useT();
  const add = useAddSportActivity();
  const today = isoDay();
  const [date, setDate] = useState(today);
  const [minutes, setMinutes] = useState("");
  const [distance, setDistance] = useState("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);

  const duration = Number.parseInt(minutes, 10);
  const durationOk = Number.isInteger(duration) && duration >= 1 && duration <= 1440;
  const km = distance.trim() ? parseDecimal(distance) : null;
  const distanceOk = !distance.trim() || (km != null && km > 0 && km <= 1000);

  const reset = () => {
    setDate(today);
    setMinutes("");
    setDistance("");
    setNote("");
    setTried(false);
  };

  const save = () => {
    setTried(true);
    if (!durationOk || !distanceOk || !date || date > today) return;
    add.mutate(
      {
        sport,
        date,
        duration_min: duration,
        ...(hasDistance && km != null ? { distance_km: km } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      },
      {
        onSuccess: () => {
          toast(t("training.sport.saved"));
          reset();
          onClose();
        },
      },
    );
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t("training.sport.logTitle", { sport: t(`sport.${sport}` as TKey) })}
      footer={
        <Button variant="primary" size="lg" block busy={add.isPending} onClick={save}>
          {t("common.save")}
        </Button>
      }
    >
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <TextField label={t("training.sport.date")} type="date" value={date} max={today} onChange={(event) => setDate(event.target.value)} />
        <TextField
          label={t("training.sport.duration")}
          inputMode="numeric"
          autoFocus
          suffix={t("unit.min")}
          value={minutes}
          onChange={(event) => setMinutes(event.target.value.replace(/\D/g, ""))}
          error={tried && !durationOk ? t("training.sport.durationError") : null}
        />
        {hasDistance && (
          <TextField
            label={t("training.sport.distance")}
            hint={t("common.optional")}
            inputMode="decimal"
            suffix={t("unit.km")}
            value={distance}
            onChange={(event) => setDistance(event.target.value)}
            error={tried && !distanceOk ? t("training.sport.distanceError") : null}
          />
        )}
        <TextField label={t("training.sport.note")} hint={t("common.optional")} maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

function SessionRow({ item }: { item: SportActivity }) {
  const { t, locale } = useT();
  const duration = useDuration();
  const remove = useDeleteSportActivity();
  const parts = [duration(item.duration_min)];
  if (item.distance_km != null) parts.push(`${num(item.distance_km, 2)} ${t("unit.km")}`);
  if (item.note) parts.push(item.note);
  return (
    <Row
      title={longDay(locale, parseDay(item.date))}
      subtitle={parts.join(" · ")}
      trailing={
        <IconButton
          label={t("training.sport.delete")}
          disabled={remove.isPending}
          onClick={() => remove.mutate(item.id, { onSuccess: () => toast(t("training.sport.deleted")) })}
        >
          <Trash2 size={18} />
        </IconButton>
      }
    />
  );
}

export function SportTab({ sport }: { sport: string }) {
  const { t, tn, locale } = useT();
  const duration = useDuration();
  const query = useSportActivities(sport);
  const [logging, setLogging] = useState(false);
  const name = t(`sport.${sport}` as TKey);

  if (query.isLoadingError) return <ErrorNote onRetry={() => query.refetch()} />;
  if (query.isPending) {
    return (
      <div className="grid gap-6">
        <Skeleton className="h-28" />
        <SkeletonRows rows={3} />
      </div>
    );
  }

  const data = query.data;
  const thisWeek = data.weeks[data.weeks.length - 1];
  const byDistance = data.has_distance && data.weeks.some((week) => (week.distance_km ?? 0) > 0);
  const bars = data.weeks.map((week, index) => {
    const value = byDistance ? week.distance_km : week.minutes;
    const label = dateText(locale, parseDay(week.start), { day: "numeric", month: "numeric" });
    return {
      key: week.start,
      label,
      value: week.sessions ? value : null,
      title: week.sessions
        ? `${label}: ${tn("count.sessions", week.sessions)}, ${byDistance ? `${num(week.distance_km ?? 0, 1)} ${t("unit.km")}` : duration(week.minutes)}`
        : `${label}: ${t("training.sport.noSessions")}`,
      current: index === data.weeks.length - 1,
    };
  });

  return (
    <div className="grid gap-8" style={sportTone(sport)}>
      <OutdatedNote of={[query]} />
      <div className="flex items-center gap-4">
        <SportBadge sport={sport} large />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg">{name}</h2>
          <p className="text-sm text-muted">{t(data.has_distance ? "training.sport.subDistance" : "training.sport.subTime")}</p>
        </div>
        <Button variant="primary" icon={<Plus size={18} />} onClick={() => setLogging(true)}>
          {t("training.sport.log")}
        </Button>
      </div>

      {data.items.length === 0 ? (
        <Empty
          title={t("training.sport.emptyTitle")}
          text={t(data.has_distance ? "training.sport.emptyDistance" : "training.sport.emptyTime")}
        />
      ) : (
        <>
          <Section title={t("training.sport.thisWeek")}>
            <Panel className="grid gap-5">
              {thisWeek?.sessions ? (
                <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
                  {thisWeek.distance_km ? (
                    <div>
                      <span className="flex items-end gap-2">
                        <DotNumber value={num(thisWeek.distance_km, 1)} height={44} />
                        <span className="text-sm text-muted">{t("unit.km")}</span>
                      </span>
                      <p className="mt-2 text-sm text-muted">{t("training.sport.distanceLabel")}</p>
                    </div>
                  ) : (
                    <div>
                      <DotNumber value={`${Math.floor(thisWeek.minutes / 60)}:${String(thisWeek.minutes % 60).padStart(2, "0")}`} height={44} />
                      <p className="mt-2 text-sm text-muted">{t("training.sport.time")}</p>
                    </div>
                  )}
                  <Stat value={thisWeek.sessions} label={t("training.sport.sessions")} />
                  {thisWeek.distance_km ? <Stat value={duration(thisWeek.minutes)} label={t("training.sport.time")} /> : null}
                </div>
              ) : (
                <p className="text-sm text-muted">{capitalize(t("training.sport.noSessions"))}</p>
              )}
              <div>
                <p className="mb-2 text-sm text-muted">{t(byDistance ? "training.sport.chartDistance" : "training.sport.chartTime")}</p>
                <Bars data={bars} label={t(byDistance ? "training.sport.chartDistance" : "training.sport.chartTime")} />
              </div>
            </Panel>
          </Section>

          <Section title={t("training.sport.recent")}>
            <Group>
              {data.items.map((item) => (
                <SessionRow key={item.id} item={item} />
              ))}
            </Group>
          </Section>
        </>
      )}

      <LogSheet sport={sport} hasDistance={data.has_distance} open={logging} onClose={() => setLogging(false)} />
    </div>
  );
}
