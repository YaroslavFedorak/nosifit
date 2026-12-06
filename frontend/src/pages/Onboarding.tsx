import { ArrowLeft, Check, ChevronRight, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Navigate } from "react-router";
import { SportIcon } from "../design/icons";
import { figure, line } from "../design/icons/kit";
import { SPORT_ICONS } from "../design/icons/sports";
import { OptionCard, Ruler, UnitSwitch, Wheel } from "../features/onboarding/controls";
import "../features/onboarding/onboarding.css";
import {
  ACTIVITIES,
  BIG_DAY_SHIFT,
  DEFAULT_ANSWERS,
  KCAL_FLOOR,
  GOALS,
  LIMITS,
  SPORTS,
  SPORT_TONE,
  bmi,
  bmiBand,
  chosenBigDays,
  loadAnswers,
  makePlan,
  saveAnswers,
  type Activity,
  type Answers,
  type BmiBand,
  type Goal,
  type Sex,
  type Sport,
} from "../features/onboarding/plan";
import { useT } from "../i18n";
import type { TKey } from "../i18n/en";
import { bootstrap } from "../lib/bootstrap";
import { cn } from "../lib/cn";
import { num, weekdayNames } from "../lib/format";
import { countStep } from "../lib/funnel";
import { useTitle } from "../lib/useTitle";
import { brand } from "../brand";
import { buttonClass } from "../ui/Button";
import { DotNumber } from "../ui/DotNumber";

const STEPS = ["welcome", "goal", "sex", "age", "height", "weight", "activity", "sports", "workouts", "steps", "budget", "split", "loading", "result"] as const;
type Step = (typeof STEPS)[number];

// The landing page links each goal to /app/start?goal=<key>, so that goal is already answered.
function goalFromUrl(): Goal | null {
  const goal = new URLSearchParams(window.location.search).get("goal");
  return (GOALS as readonly string[]).includes(goal ?? "") ? (goal as Goal) : null;
}

const LOADING_MS = 9000;


function Pictogram({ markup, size = 30 }: { markup: string; size?: number }) {
  return <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" dangerouslySetInnerHTML={{ __html: markup }} />;
}

const GOAL_ICON: Record<Goal, ReactNode> = {
  fat_loss: <TrendIcon d="M4 7l6 6 4-4 6 6M20 10v5h-5" />,
  maintenance: <TrendIcon d="M4 9h16M4 15h16" />,
  muscle_gain: <TrendIcon d="M4 17l6-6 4 4 6-6M20 14V9h-5" />,
  recomposition: <TrendIcon d="M4 12h4l3-6 4 12 3-6h2" />,
  strength: <TrendIcon d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12" />,
};

function TrendIcon({ d }: { d: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const ACTIVITY_ICON: Record<Activity, string> = {
  "1.2": figure({ h: [20, 9], n: [20, 14.5], p: [20, 29], e1: [24, 22], w1: [30, 24], k1: [31, 29], f1: [31, 42], k2: [30, 31], f2: [30, 42] }) + line("M13 30H24M15 30V43", 2.2, 0.7),
  "1.375": figure({ h: [24, 7], n: [24, 12.5], p: [24, 27], e1: [19, 20], w1: [18, 27], e2: [29, 20], w2: [30, 27], k1: [22, 35.5], f1: [21, 44], k2: [26, 35.5], f2: [27, 44], flat: 1 }),
  "1.55": SPORT_ICONS.walk ?? "",
  "1.725":
    figure({ h: [21, 9], n: [21, 14], p: [19, 28], e1: [27, 19], w1: [32, 22], e2: [26, 21], w2: [31, 24], k1: [22, 36], f1: [21, 44], k2: [17, 36], f2: [15, 44] }) +
    `<rect x="30" y="18" width="12" height="10" rx="1.5" fill="currentColor" opacity=".8"/>`,
  "1.9": SPORT_ICONS.run ?? "",
};

type ActivityKey = "1_2" | "1_375" | "1_55" | "1_725" | "1_9";
const activityKey = (activity: Activity) => activity.replace(".", "_") as ActivityKey;

const BAND_TONE: Record<BmiBand, string> = { low: "var(--color-water)", normal: "var(--color-success)", high: "var(--color-warn)", veryHigh: "var(--color-error)" };
const bandAt = (value: number) => BAND_TONE[bmiBand(value)];

const STEP_TONE: Partial<Record<Step, string>> = {
  age: "var(--color-nutrition)",
  height: "var(--color-nutrition)",
  weight: "var(--color-nutrition)",
  workouts: "var(--color-training)",
  steps: "var(--color-training)",
  budget: "var(--color-nutrition)",
  split: "var(--color-nutrition)",
  result: "var(--color-nutrition)",
};

function feetText(cm: number): string {
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)} ${inches % 12}`;
}

function useWeekdays(): string[] {
  const { locale } = useT();
  return useMemo(() => weekdayNames(locale), [locale]);
}

export default function Onboarding() {
  const { t } = useT();
  const weekdays = useWeekdays();
  useTitle(t("ob.title"));
  const [preset] = useState(goalFromUrl);
  const [answers, setAnswers] = useState<Answers>(() => {
    const saved = loadAnswers() ?? DEFAULT_ANSWERS;
    return preset ? { ...saved, goal: preset } : saved;
  });
  const [index, setIndex] = useState(() => (preset ? STEPS.indexOf("sex") : 0));
  const [heightUnit, setHeightUnit] = useState<"cm" | "ft">("cm");
  const [weightUnit, setWeightUnit] = useState<"kg" | "lb">("kg");
  const step = STEPS[index] ?? "welcome";
  const heading = useRef<HTMLHeadingElement>(null);

  const set = <K extends keyof Answers>(key: K, value: Answers[K]) => setAnswers((current) => ({ ...current, [key]: value }));
  const go = (delta: number) => setIndex((current) => Math.min(STEPS.length - 1, Math.max(0, current + delta)));
  const pickThenNext = <K extends keyof Answers>(key: K, value: Answers[K]) => {
    set(key, value);
    window.setTimeout(() => go(1), 240);
  };

  useEffect(() => {
    saveAnswers(answers, step === "result");
  }, [answers, step]);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  useEffect(() => {
    if (!bootstrap.user && preset) {
      countStep("ob_welcome");
      countStep("ob_goal");
    }
  }, [preset]);

  useEffect(() => {
    if (!bootstrap.user) countStep(`ob_${step}`);
  }, [step]);

  if (bootstrap.user) return <Navigate to="/dashboard" replace />;

  const progress = step === "loading" || step === "result" ? 1 : index / (STEPS.length - 2);
  const screen = renderStep();

  return (
    <div className="ob-screen" style={{ "--tone": STEP_TONE[step] ?? "var(--color-accent)" } as CSSProperties}>
      <div className="ob-shell">
        <Summary answers={answers} index={index} />
        <div className="ob-col">
          <div className="flex h-11 items-center gap-4">
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label={t("common.back")}
              className={cn("grid size-11 place-items-center rounded-pill bg-paper-3", (index === 0 || step === "loading") && "invisible")}
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
            <div className="ob-progress" role="progressbar" aria-label={t("ob.progress")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <i style={{ transform: `scaleX(${progress})` }} />
            </div>
          </div>
          <div className="flex min-h-0 flex-1 flex-col pt-7">
            {screen.title && (
              <h1 ref={heading} tabIndex={-1} className="text-center text-2xl outline-none">
                {screen.title}
              </h1>
            )}
            {screen.sub && <p className="mt-2.5 text-center text-muted">{screen.sub}</p>}
            <div className="ob-main">{screen.body}</div>
          </div>
          {screen.foot && <div className="pt-2">{screen.foot}</div>}
        </div>
      </div>
    </div>
  );

  function next(label: TKey = "common.continue", disabled = false) {
    return (
      <button type="button" disabled={disabled} onClick={() => go(1)} className={cn(buttonClass({ variant: "primary", size: "lg", block: true }), "relative")}>
        {t(label)}
        <ChevronRight size={20} className="absolute right-5" aria-hidden="true" />
      </button>
    );
  }

  function renderStep(): { title?: ReactNode; sub?: ReactNode; body: ReactNode; foot?: ReactNode } {
    switch (step) {
      case "welcome":
        return {
          body: (
            <div className="flex flex-col items-center gap-6 text-center">
              <img src={brand.mark} width={88} height={88} alt="" />
              <h1 ref={heading} tabIndex={-1} className="max-w-[18ch] text-3xl outline-none">
                {t("ob.welcome.title")}
              </h1>
              <p className="max-w-[40ch] text-ink-2">{t("ob.welcome.text")}</p>
            </div>
          ),
          foot: (
            <>
              {next("ob.welcome.start")}
              <a href="/auth/login" className={cn(buttonClass({ variant: "quiet", block: true }), "mt-1")}>
                {t("ob.welcome.signIn")}
              </a>
            </>
          ),
        };
      case "goal":
        return {
          title: t("ob.goal.title"),
          body: GOALS.map((goal) => (
            <OptionCard key={goal} icon={GOAL_ICON[goal]} title={t(`ob.goal.${goal}`)} note={t(`ob.goal.${goal}.note`)} selected={answers.goal === goal} onClick={() => pickThenNext("goal", goal)} />
          )),
        };
      case "sex":
        return {
          title: t("ob.sex.title"),
          sub: t("ob.sex.sub"),
          body: (
            <div className="grid grid-cols-2 gap-3">
              {(["female", "male"] as Sex[]).map((sex) => (
                <button key={sex} type="button" aria-pressed={answers.sex === sex} onClick={() => pickThenNext("sex", sex)} className="ob-big">
                  <Pictogram
                    size={64}
                    markup={
                      sex === "female"
                        ? figure({ h: [24, 7], n: [24, 12.5], p: [24, 27], e1: [19.5, 19], w1: [18.5, 26], e2: [28.5, 19], w2: [29.5, 26], k1: [22, 35.5], f1: [21, 44], k2: [26, 35.5], f2: [27, 44], flat: 1 }) +
                          `<path d="M24 14l-7 17h14z" fill="currentColor"/>`
                        : figure({ h: [24, 7], n: [24, 12.5], p: [24, 27], e1: [19, 20], w1: [18, 27], e2: [29, 20], w2: [30, 27], k1: [22, 35.5], f1: [21, 44], k2: [26, 35.5], f2: [27, 44], flat: 1 })
                    }
                  />
                  {t(`ob.sex.${sex}`)}
                </button>
              ))}
            </div>
          ),
        };
      case "age":
        return {
          title: t("ob.age.title"),
          body: (
            <>
              <DotNumber value={String(answers.age)} height={84} className="self-center" />
              <p className="-mt-1 text-center font-medium text-muted">{t("ob.age.unit")}</p>
              <Wheel min={LIMITS.age[0]} max={LIMITS.age[1]} value={answers.age} onChange={(age) => set("age", age)} label={t("ob.age.title")} />
            </>
          ),
          foot: next(),
        };
      case "height": {
        const cm = heightUnit === "cm";
        return {
          title: t("ob.height.title"),
          body: (
            <>
              <UnitSwitch label={t("ob.unit")} value={heightUnit} onChange={setHeightUnit} options={[{ id: "cm", label: t("ob.unit.cm") }, { id: "ft", label: t("ob.unit.ft") }]} />
              <div className="grid min-h-[300px] flex-1 grid-cols-[7.5rem_1fr] items-center">
                <Ruler
                  vertical
                  min={LIMITS.height[0]}
                  max={LIMITS.height[1]}
                  step={1}
                  major={10}
                  mid={5}
                  value={answers.height}
                  onChange={(height) => set("height", height)}
                  label={t("ob.height.title")}
                  format={(value) => (cm ? String(value) : feetText(value).replace(" ", "′") + "″")}
                />
                <div className="flex flex-col items-center gap-1.5">
                  <DotNumber value={cm ? String(answers.height) : feetText(answers.height)} height={64} />
                  <span className="text-lg font-medium text-muted">{cm ? t("ob.unit.cm") : t("ob.unit.ftIn")}</span>
                </div>
              </div>
            </>
          ),
          foot: next(),
        };
      }
      case "weight": {
        const kg = weightUnit === "kg";
        return {
          title: t("ob.weight.title"),
          body: (
            <>
              <UnitSwitch label={t("ob.unit")} value={weightUnit} onChange={setWeightUnit} options={[{ id: "kg", label: t("unit.kg") }, { id: "lb", label: t("ob.unit.lb") }]} />
              <div className="flex items-end justify-center gap-2.5">
                <DotNumber value={kg ? answers.weight.toFixed(1) : (answers.weight * 2.2046).toFixed(0)} height={68} />
                <span className="pb-0.5 text-lg font-medium text-muted">{kg ? t("unit.kg") : t("ob.unit.lb")}</span>
              </div>
              <Ruler
                min={LIMITS.weight[0]}
                max={LIMITS.weight[1]}
                step={0.1}
                major={10}
                mid={5}
                value={answers.weight}
                onChange={(weight) => set("weight", weight)}
                label={t("ob.weight.title")}
                format={(value) => (kg ? num(value, 0) : num(value * 2.2046, 0))}
              />
              <BmiCard answers={answers} />
            </>
          ),
          foot: next(),
        };
      }
      case "activity":
        return {
          title: t("ob.activity.title"),
          sub: t("ob.activity.sub"),
          body: ACTIVITIES.map((activity) => (
            <OptionCard
              key={activity}
              icon={<Pictogram markup={ACTIVITY_ICON[activity]} />}
              title={t(`ob.activity.${activityKey(activity)}`)}
              note={t(`ob.activity.${activityKey(activity)}.note`)}
              selected={answers.activity === activity}
              onClick={() => pickThenNext("activity", activity)}
            />
          )),
        };
      case "sports":
        return {
          title: t("ob.sports.title"),
          sub: t("ob.sports.sub"),
          body: (
            <div className="ob-sports">
              {SPORTS.map((sport) => (
                <SportTile key={sport} sport={sport} selected={answers.sports.includes(sport)} onToggle={() => set("sports", toggle(answers.sports, sport))} />
              ))}
            </div>
          ),
          foot: (
            <>
              {next("common.continue", answers.sports.length === 0)}
              <button type="button" onClick={() => { set("sports", []); go(1); }} className={cn(buttonClass({ variant: "quiet", block: true }), "mt-1")}>
                {t("ob.sports.none")}
              </button>
            </>
          ),
        };
      case "workouts":
        return {
          title: t("ob.workouts.title"),
          sub: t("ob.workouts.sub"),
          body: (
            <>
              <div className="flex items-center justify-center gap-7">
                <RoundButton label={t("common.decrease")} disabled={answers.workouts <= LIMITS.workouts[0]} onClick={() => set("workouts", answers.workouts - 1)}>
                  <Minus size={22} aria-hidden="true" />
                </RoundButton>
                <DotNumber value={String(answers.workouts)} height={110} />
                <RoundButton label={t("common.increase")} disabled={answers.workouts >= LIMITS.workouts[1]} onClick={() => set("workouts", answers.workouts + 1)}>
                  <Plus size={22} aria-hidden="true" />
                </RoundButton>
              </div>
              <p className="text-center font-medium text-muted" aria-live="polite">
                {answers.workouts === 0 ? t("ob.workouts.none") : t("ob.workouts.unit")}
              </p>
            </>
          ),
          foot: next(),
        };
      case "steps":
        return {
          title: t("ob.steps.title"),
          body: (
            <>
              <DotNumber value={num(answers.steps, 0)} height={70} className="self-center" />
              <p className="-mt-1 text-center font-medium text-muted">{t("ob.steps.unit")}</p>
              <Ruler
                className="mt-5"
                min={LIMITS.steps[0]}
                max={LIMITS.steps[1]}
                step={500}
                tick={16}
                major={4}
                mid={2}
                value={answers.steps}
                onChange={(steps) => set("steps", steps)}
                label={t("ob.steps.title")}
                format={(value) => num(value, 0)}
              />
              <p className="text-center text-sm text-muted">{t("ob.steps.hint")}</p>
            </>
          ),
          foot: next(),
        };
      case "budget": {
        const kcal = makePlan(answers).kcal;
        return {
          title: t("ob.budget.title"),
          body: (
            <>
              <div className="rounded-[20px] border border-rule bg-paper-2 p-[18px]">
                <div className="grid grid-cols-7 gap-1.5 text-center">
                  {weekdays.map((name) => (
                    <div key={name} className="rounded-xl bg-paper-3 px-0.5 py-2">
                      <p className="figure text-xs font-semibold">{num(kcal, 0)}</p>
                      <p className="mt-0.5 text-xs text-muted">{name}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 border-t border-rule pt-4 text-center">
                  <DotNumber value={num(kcal * 7, 0)} height={52} className="justify-center" />
                  <p className="mt-1.5 font-medium text-muted">{t("ob.budget.week")}</p>
                </div>
              </div>
              <p className="text-center text-sm text-muted">{t("ob.budget.text")}</p>
            </>
          ),
          foot: next(),
        };
      }
      case "split": {
        const kcal = makePlan(answers).kcal;
        const days = answers.bigDays;
        const give = Math.min(BIG_DAY_SHIFT, Math.max(0, kcal - KCAL_FLOOR));
        const big = days.length ? Math.round(kcal + (give * (7 - days.length)) / days.length) : kcal;
        const toggleDay = (day: number) =>
          set("bigDays", days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b));
        return {
          title: t("budget.splitTitle"),
          body: (
            <>
              <OptionCard
                icon={<TrendIcon d="M4 9h16M4 15h16" />}
                title={t("budget.splitEven")}
                note={t("ob.split.evenNote", { n: num(kcal, 0) })}
                selected={answers.split === "even"}
                onClick={() => pickThenNext("split", "even")}
              />
              <OptionCard
                icon={<TrendIcon d="M5 20V12M10 20V9M15 20V4M20 20V11" />}
                title={t("budget.splitMore")}
                note={t("ob.split.moreNote")}
                selected={answers.split === "more"}
                onClick={() => set("split", "more")}
              />
              {answers.split === "more" && (
                <div className="rounded-[20px] border border-rule bg-paper-2 p-4">
                  <p className="font-medium">{t("budget.whichDays")}</p>
                  <div className="mt-3 grid grid-cols-7 gap-1.5">
                    {weekdays.map((name, day) => (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={days.includes(day)}
                        onClick={() => toggleDay(day)}
                        className="min-h-11 rounded-xl border border-rule text-sm font-medium text-ink-2 aria-pressed:border-tone aria-pressed:bg-tone-soft aria-pressed:text-ink"
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                  <p className="mt-3 text-sm text-muted" aria-live="polite">
                    {chosenBigDays(answers).length
                      ? t("budget.moreText", { big: num(big, 0), small: num(kcal - give, 0) })
                      : t("budget.pickDays")}
                  </p>
                </div>
              )}
            </>
          ),
          foot: next("common.continue", !answers.split || (answers.split === "more" && chosenBigDays(answers).length === 0)),
        };
      }
      case "loading":
        return { title: t("ob.loading.title"), body: <Loading onDone={() => go(1)} /> };
      case "result":
        return { title: t("ob.result.title"), body: <Result answers={answers} /> };
    }
  }
}

function toggle(list: Sport[], sport: Sport): Sport[] {
  return list.includes(sport) ? list.filter((item) => item !== sport) : [...list, sport];
}

function RoundButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="grid size-14 place-items-center rounded-pill bg-paper-3 transition-opacity disabled:opacity-40">
      {children}
    </button>
  );
}

function SportTile({ sport, selected, onToggle }: { sport: Sport; selected: boolean; onToggle: () => void }) {
  const { t } = useT();
  return (
    <button type="button" aria-pressed={selected} onClick={onToggle} className="ob-tile" style={{ "--tone": `var(--color-${SPORT_TONE[sport]})` } as CSSProperties}>
      <span className="ob-tile-icon">
        <SportIcon sport={sport} size={34} />
      </span>
      {t(`sport.${sport}`)}
      {selected && (
        <span className="ob-tile-check">
          <Check size={12} strokeWidth={3.2} aria-hidden="true" />
        </span>
      )}
    </button>
  );
}

function BmiCard({ answers }: { answers: Answers }) {
  const { t } = useT();
  const value = bmi(answers);
  const band = bmiBand(value);
  const [lo, hi, count] = [15, 40, 36];
  const bars = Array.from({ length: count }, (_, i) => {
    const x = lo + ((hi - lo) * (i + 0.5)) / count;
    const distance = Math.abs(x - value);
    const near = distance < 2.2;
    return <i key={i} className={near ? "near" : undefined} style={{ height: near ? 8 + (1 - distance / 2.2) * 46 : 8, background: bandAt(x) }} />;
  });
  return (
    <div className="rounded-[20px] border border-rule bg-paper-2 p-[18px]">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-muted">{t("ob.bmi.title")}</p>
          <p className="figure text-[2.488rem] font-semibold leading-tight">{num(value, 1)}</p>
        </div>
        <span className="rounded-pill px-3 py-1.5 text-sm font-semibold" style={{ color: BAND_TONE[band], background: `color-mix(in oklab, ${BAND_TONE[band]} 18%, transparent)` }}>
          {t(`ob.bmi.${band}`)}
        </span>
      </div>
      <div className="ob-bmi" aria-hidden="true">
        {bars}
      </div>
      <p className="mt-2 text-sm text-ink-2">{t(`ob.bmi.${band}.text`)}</p>
    </div>
  );
}

function Loading({ onDone }: { onDone: () => void }) {
  const { t } = useT();
  const [share, setShare] = useState(0);
  const items: TKey[] = ["ob.loading.bmr", "ob.loading.kcal", "ob.loading.macros", "ob.loading.sports", "ob.loading.steps"];
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const total = reduced ? 1500 : LOADING_MS;
    const start = performance.now();
    let frame = 0;
    let finish = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / total);
      setShare(1 - Math.pow(1 - k, 1.6));
      if (k < 1) frame = requestAnimationFrame(tick);
      else finish = window.setTimeout(() => done.current(), 600);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(finish);
    };
  }, []);

  const percent = Math.round(share * 100);
  return (
    <div className="flex flex-col items-center text-center">
      <div className="ob-ring" role="progressbar" aria-label={t("ob.loading.title")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="44" fill="none" stroke="var(--color-paper-3)" strokeWidth="7" />
          <circle cx="50" cy="50" r="44" fill="none" stroke="var(--color-accent)" strokeWidth="7" strokeLinecap="round" strokeDasharray="276.5" strokeDashoffset={276.5 * (1 - share)} />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-ink">
          <DotNumber value={String(percent)} height={44} className="text-ink" />
        </div>
      </div>
      <ul className="ob-checks mt-7 grid w-full gap-2.5 text-left">
        {items.map((key, i) => {
          const from = i / items.length;
          const to = (i + 1) / items.length;
          const state = share >= to ? "done" : share >= from ? "now" : "";
          return (
            <li key={key} className={state}>
              <span className="ob-dot">{state === "done" && <Check size={14} strokeWidth={3} aria-hidden="true" />}</span>
              {t(key)}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Result({ answers }: { answers: Answers }) {
  const { t } = useT();
  const plan = useMemo(() => makePlan(answers), [answers]);
  const macro = (label: TKey, grams: number, kcalPerGram: number, share: number) => (
    <div className="ob-macro">
      <span>{t(label)}</span>
      <span className="ob-macro-bar">
        <i style={{ transform: `scaleX(${Math.min(1, (grams * kcalPerGram) / (plan.kcal * share)).toFixed(2)})` }} />
      </span>
      <b className="figure text-right text-ink">
        {num(grams, 0)} {t("unit.g")}
      </b>
    </div>
  );
  return (
    <div className="flex flex-col gap-2.5">
      <div className="rounded-[20px] border border-rule bg-paper-2 p-[18px] text-center">
        <p className="text-sm font-medium text-muted">{t("ob.result.kcal")}</p>
        <DotNumber value={num(plan.kcal, 0)} height={52} className="mt-2.5 justify-center" />
        <p className="mb-2.5 mt-1.5 text-sm text-muted">{t("ob.result.week", { n: num(plan.kcal * 7, 0) })}</p>
        <div className="mt-3 grid gap-2 text-left">
          {macro("ob.result.protein", plan.protein, 4, 0.45)}
          {macro("ob.result.fat", plan.fat, 9, 0.45)}
          {macro("ob.result.carbs", plan.carbs, 4, 0.6)}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-rule bg-paper-2 p-3.5">
          <p className="text-sm font-medium text-muted">{t("ob.result.steps")}</p>
          <p className="figure mt-0.5 text-[1.44rem] font-semibold">{num(answers.steps, 0)}</p>
        </div>
        <div className="rounded-2xl border border-rule bg-paper-2 p-3.5">
          <p className="text-sm font-medium text-muted">{t("ob.result.workouts")}</p>
          <p className="figure mt-0.5 text-[1.44rem] font-semibold">{answers.workouts}</p>
        </div>
      </div>
      {answers.sports.length > 0 && (
        <p className="text-center text-sm text-muted">{t("ob.result.sports", { list: answers.sports.map((sport) => t(`sport.${sport}`)).join(", ") })}</p>
      )}
      <div className="mt-1.5 grid gap-2.5">
        <a href="/auth/google" className={buttonClass({ variant: "primary", size: "lg", block: true })}>
          {t("ob.result.google")}
        </a>
        <a href="/auth/github" className={buttonClass({ size: "lg", block: true })}>
          {t("ob.result.github")}
        </a>
        <a href="/auth/register" className={buttonClass({ size: "lg", block: true })}>
          {t("ob.result.email")}
        </a>
      </div>
      <p className="mt-1 text-center text-xs text-muted">{t("ob.result.fine")}</p>
    </div>
  );
}

function Summary({ answers, index }: { answers: Answers; index: number }) {
  const { t } = useT();
  const weekdays = useWeekdays();
  const reached = (step: Step) => index > STEPS.indexOf(step);
  const rows: Array<[string, string]> = [];
  if (answers.goal) rows.push([t("ob.sum.goal"), t(`ob.goal.${answers.goal}`)]);
  if (answers.sex) rows.push([t("ob.sum.sex"), t(`ob.sex.${answers.sex}`)]);
  if (reached("age")) rows.push([t("ob.sum.age"), String(answers.age)]);
  if (reached("height")) rows.push([t("ob.sum.height"), `${answers.height} ${t("ob.unit.cm")}`]);
  if (reached("weight")) rows.push([t("ob.sum.weight"), `${num(answers.weight, 1)} ${t("unit.kg")}`]);
  if (answers.activity) rows.push([t("ob.sum.day"), t(`ob.activity.${activityKey(answers.activity)}`)]);
  if (answers.sports.length) rows.push([t("ob.sum.sports"), answers.sports.map((sport) => t(`sport.${sport}`)).join(", ")]);
  if (reached("workouts")) rows.push([t("ob.sum.workouts"), String(answers.workouts)]);
  if (reached("steps")) rows.push([t("ob.sum.steps"), num(answers.steps, 0)]);
  if (reached("split") && answers.split) {
    const days = chosenBigDays(answers);
    rows.push([t("budget.split"), days.length ? days.map((day) => weekdays[day]).join(", ") : t("budget.splitEven")]);
  }
  if (reached("activity")) rows.push([t("ob.sum.kcal"), `${num(makePlan(answers).kcal, 0)} ${t("unit.kcal")}`]);
  return (
    <aside className="ob-aside" aria-label={t("ob.sum.title")}>
      <img src={brand.lockup} alt={t("app.name")} className="h-7 w-auto self-start" />
      <h2 className="text-xl">{t("ob.sum.title")}</h2>
      <dl className="grid overflow-y-auto">
        {rows.length ? (
          rows.map(([term, value]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{value}</dd>
            </div>
          ))
        ) : (
          <div>
            <dt>{t("ob.sum.empty")}</dt>
            <dd />
          </div>
        )}
      </dl>
    </aside>
  );
}
