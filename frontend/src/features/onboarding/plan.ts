/*
 * The answers of the onboarding and the plan they give. The numbers follow
 * backend/app/services/nutrition/calories_service.py step by step, so the
 * plan shown before sign-up is the plan the account starts with.
 */

export const GOALS = ["fat_loss", "maintenance", "muscle_gain", "recomposition", "strength"] as const;
export type Goal = (typeof GOALS)[number];

export const ACTIVITIES = ["1.2", "1.375", "1.55", "1.725", "1.9"] as const;
export type Activity = (typeof ACTIVITIES)[number];

export type Sex = "male" | "female";

export type Split = "even" | "more";

export const SPORT_GROUPS = [
  { tone: "training", sports: ["free", "strength", "functional", "hiit", "climb"] },
  { tone: "warn", sports: ["run", "walk", "cycle", "hike", "ski", "skate"] },
  { tone: "water", sports: ["swim", "row"] },
  { tone: "success", sports: ["football", "basketball", "volleyball", "handball"] },
  { tone: "recovery", sports: ["tennis", "padel", "badminton", "tabletennis"] },
  { tone: "error", sports: ["boxing", "martial"] },
  { tone: "nutrition", sports: ["yoga", "stretch", "dance"] },
] as const;
export type Sport = (typeof SPORT_GROUPS)[number]["sports"][number];
export const SPORTS: Sport[] = SPORT_GROUPS.flatMap((group) => [...group.sports]);
export const SPORT_TONE = Object.fromEntries(
  SPORT_GROUPS.flatMap((group) => group.sports.map((sport) => [sport, group.tone])),
) as Record<Sport, (typeof SPORT_GROUPS)[number]["tone"]>;

export interface Answers {
  goal: Goal | null;
  sex: Sex | null;
  age: number;
  height: number;
  weight: number;
  activity: Activity | null;
  sports: Sport[];
  workouts: number;
  steps: number;
  split: Split | null;
  /** Weekdays with a bigger share of the week's calories, 0 = Monday. */
  bigDays: number[];
}

export const LIMITS = {
  age: [16, 90],
  height: [120, 230],
  weight: [35, 200],
  workouts: [0, 7],
  steps: [2000, 30000],
} as const;

export const DEFAULT_ANSWERS: Answers = {
  goal: null,
  sex: null,
  age: 28,
  height: 172,
  weight: 72,
  activity: null,
  sports: [],
  workouts: 3,
  steps: 8000,
  split: null,
  bigDays: [5],
};

/** Mirror BIG_DAY_SHIFT and KCAL_FLOOR in backend/app/services/nutrition/budget_service.py. */
export const BIG_DAY_SHIFT = 150;
export const KCAL_FLOOR = 1200;

/** The bigger days to send, or none for an even week. */
export const chosenBigDays = (answers: Answers): number[] =>
  answers.split === "more" && answers.bigDays.length > 0 && answers.bigDays.length < 7 ? answers.bigDays : [];

const ADJUSTMENT: Record<Goal, number> = { fat_loss: -0.15, maintenance: 0, muscle_gain: 0.1, recomposition: 0, strength: 0.05 };
const PROTEIN: Record<Goal, number> = { fat_loss: 2.0, maintenance: 1.6, muscle_gain: 1.6, recomposition: 1.8, strength: 1.8 };

export interface Plan {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

export function makePlan(answers: Answers): Plan {
  const { weight, height, age } = answers;
  const goal = answers.goal ?? "maintenance";
  const base = 10 * weight + 6.25 * height - 5 * age;
  const bmr = answers.sex === "female" ? base - 161 : answers.sex === "male" ? base + 5 : base - 78;
  const minimum = answers.sex === "female" ? 1200 : answers.sex === "male" ? 1500 : 1350;
  const tdee = bmr * Number(answers.activity ?? "1.55");
  const kcal = Math.round(Math.min(Math.max(tdee * (1 + ADJUSTMENT[goal]), minimum), 6000));

  const protein = Math.min(weight * PROTEIN[goal], (kcal * 0.35) / 4);
  const available = Math.max(kcal - protein * 4, 0);
  let fatKcal = Math.min(kcal * 0.28, available);
  fatKcal = Math.max(fatKcal, Math.min(kcal * 0.2, available));
  fatKcal = Math.min(fatKcal, kcal * 0.35, available);
  let carbKcal = Math.max(kcal - protein * 4 - fatKcal, 0);

  // Carbohydrate is kept between 45% and 65% of the energy by moving
  // calories to or from fat, never below 20% or above 35% for fat.
  const ratio = carbKcal / kcal;
  if (ratio < 0.45) {
    const shift = Math.min(kcal * 0.45 - carbKcal, Math.max(fatKcal - kcal * 0.2, 0));
    fatKcal -= shift;
    carbKcal += shift;
  } else if (ratio > 0.65) {
    const shift = Math.min(carbKcal - kcal * 0.65, Math.max(kcal * 0.35 - fatKcal, 0));
    fatKcal += shift;
    carbKcal -= shift;
  }
  return { kcal, protein: Math.round(protein), fat: Math.round(fatKcal / 9), carbs: Math.round(carbKcal / 4) };
}

export function bmi(answers: Pick<Answers, "weight" | "height">): number {
  return answers.weight / (answers.height / 100) ** 2;
}

export type BmiBand = "low" | "normal" | "high" | "veryHigh";

export function bmiBand(value: number): BmiBand {
  if (value < 18.5) return "low";
  if (value < 25) return "normal";
  if (value < 30) return "high";
  return "veryHigh";
}

/*
 * The answers wait in this browser until the account exists: the sign-up
 * forms read them to fill their fields (web/app/static/ts/auth/onboarding-prefill.ts),
 * and the app sends the steps goal and the sports once the person is in.
 */
export const STORAGE_KEY = "nosifit.onboarding";

export function saveAnswers(answers: Answers, finished = false): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...answers, finished, savedAt: Date.now() }));
  } catch {
    // Private mode or a full storage: the plan still shows, only the prefill is lost.
  }
}

export function loadAnswers(): Answers | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<Answers>;
    return {
      ...DEFAULT_ANSWERS,
      ...data,
      sports: Array.isArray(data.sports) ? data.sports.filter((s): s is Sport => SPORTS.includes(s as Sport)) : [],
      split: data.split === "even" || data.split === "more" ? data.split : null,
      bigDays: Array.isArray(data.bigDays) ? [...new Set(data.bigDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b) : DEFAULT_ANSWERS.bigDays,
    };
  } catch {
    return null;
  }
}

/** The answers of a finished onboarding: only those are sent to a new account. */
export function finishedAnswers(): Answers | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw || (JSON.parse(raw) as { finished?: boolean }).finished !== true) return null;
  } catch {
    return null;
  }
  return loadAnswers();
}

export function clearAnswers(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}
