import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { diaryFromPast, diaryFromToday, type DiaryDay } from "../domain/nutrition";
import { api } from "../lib/api";
import { bootstrap } from "../lib/bootstrap";
import { isoDay } from "../lib/format";
import type {
  AccountSummary,
  DashboardDay,
  DashboardRecommendation,
  DashboardToday,
  Dish,
  ExerciseHistory,
  ExerciseOption,
  Habit,
  HabitCatalogItem,
  NutritionHeatmapDay,
  NutritionPastDay,
  NutritionStats,
  NutritionTip,
  NutritionToday,
  Plan,
  PlanWeek,
  Product,
  ProductSubmission,
  RecoveryDayDetails,
  RecoveryHeatmapDay,
  RecoverySnapshot,
  Reminders,
  SportActivities,
  StepsRange,
  TrainingDayDetails,
  TrainingHeatmapDay,
  TrainingRecommendations,
  TrainingSession,
  TrainingSetup,
  TrainingToday,
  WaterDay,
  WeekBudget,
  WeeklyMuscle,
  WeightInfo,
} from "./types";

const locale = (): string => bootstrap.locale;
const userId = (): number => bootstrap.user?.id ?? 0;

/**
 * Heatmap endpoints answer one calendar year at a time. In January and
 * February recent weeks reach into the previous year, so fetch both.
 */
const yearsNearby = (now: Date): number[] => (now.getMonth() < 2 ? [now.getFullYear() - 1, now.getFullYear()] : [now.getFullYear()]);

async function recentYears<T>(path: (year: number) => string): Promise<T[]> {
  const parts = await Promise.all(yearsNearby(new Date()).map((year) => api.get<{ days: T[] }>(path(year))));
  return parts.flatMap((part) => part.days);
}

/* Dashboard */

export const useDashboardToday = () =>
  useQuery({ queryKey: ["dashboard", "today"], queryFn: () => api.get<DashboardToday>("/api/dashboard/today") });

/*
 * A query that a page reads as soon as it opens is described once, as
 * options: the hook uses them, and api/prefetch.ts starts the same request
 * before the page has rendered. One description, so the two always share
 * the key and the answer is fetched once.
 */

export const dashboardHeatmapQuery = () =>
  queryOptions({
    queryKey: ["dashboard", "heatmap"],
    queryFn: async () => (await api.get<{ days: DashboardDay[] }>("/api/dashboard/heatmap")).days,
  });
export const useDashboardHeatmap = () => useQuery(dashboardHeatmapQuery());

export const dashboardRecommendationQuery = () =>
  queryOptions({
    queryKey: ["dashboard", "recommendation"],
    queryFn: () => api.get<DashboardRecommendation>("/api/dashboard/recommendation"),
  });
export const useDashboardRecommendation = () => useQuery(dashboardRecommendationQuery());

/* Training */

export const trainingSessionQuery = () =>
  queryOptions({
    queryKey: ["training", "session"],
    queryFn: async () => (await api.get<{ session: TrainingSession | null }>(`/api/training/sessions/today?locale=${locale()}`)).session,
  });
export const useTrainingSession = () => useQuery(trainingSessionQuery());

export const trainingTodayQuery = () =>
  queryOptions({ queryKey: ["training", "today"], queryFn: () => api.get<TrainingToday>("/api/training/today") });
export const useTrainingToday = () => useQuery(trainingTodayQuery());

export const plansQuery = () => queryOptions({ queryKey: ["training", "plans"], queryFn: () => api.get<Plan[]>("/api/training/plans") });
export const usePlans = () => useQuery(plansQuery());

export const trainingSetupQuery = () =>
  queryOptions({ queryKey: ["training", "setup"], queryFn: () => api.get<TrainingSetup>("/api/training/setup"), staleTime: 60_000 });
export const useTrainingSetup = () => useQuery(trainingSetupQuery());

export const usePlanWeek = (planId: number | null | undefined) =>
  useQuery({
    queryKey: ["training", "plans", "week", planId],
    queryFn: () => api.get<PlanWeek>(`/api/training/plans/${planId}/week`),
    enabled: planId != null,
  });

export const useWeeklySets = (enabled = true) =>
  useQuery({
    queryKey: ["training", "weekly"],
    queryFn: async () =>
      (await api.get<{ weekly_sets?: { muscles: WeeklyMuscle[] } | null }>("/api/training/analytics")).weekly_sets?.muscles ?? [],
    enabled,
  });

export const trainingRecommendationsQuery = () =>
  queryOptions({
    queryKey: ["training", "recommendations"],
    queryFn: () => api.get<TrainingRecommendations>("/api/training/recommendations"),
  });
export const useTrainingRecommendations = (enabled = true) => useQuery({ ...trainingRecommendationsQuery(), enabled });

export const trainingHeatmapQuery = () =>
  queryOptions({
    queryKey: ["training", "heatmap"],
    queryFn: () => recentYears<TrainingHeatmapDay>((year) => `/api/training/heatmap?year=${year}`),
  });
export const useTrainingHeatmap = (enabled = true) => useQuery({ ...trainingHeatmapQuery(), enabled });

/** Last year's days, for a look further back; early in the year the recent ones already hold them. */
export const useLastYearTraining = (enabled: boolean) => {
  const now = new Date();
  const year = now.getFullYear() - 1;
  return useQuery({
    queryKey: ["training", "heatmap", year],
    queryFn: async () => (await api.get<{ days: TrainingHeatmapDay[] }>(`/api/training/heatmap?year=${year}`)).days,
    enabled: enabled && !yearsNearby(now).includes(year),
  });
};

export const stepsQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: ["steps", from, to],
    queryFn: () => api.get<StepsRange>(`/api/steps?from=${from}&to=${to}`),
  });

export const useSteps = (from: string, to: string, enabled = true) => useQuery({ ...stepsQuery(from, to), enabled, placeholderData: keepPreviousData });

export const useSportActivities = (sport: string) =>
  useQuery({
    queryKey: ["training", "sport", sport],
    queryFn: () => api.get<SportActivities>(`/api/sports/${sport}/activities`),
  });

export const useExerciseOptions = (query: string, enabled: boolean) =>
  useQuery({
    queryKey: ["training", "exercises", query],
    queryFn: async () =>
      (
        await api.get<{ items: ExerciseOption[] }>(
          query
            ? `/api/training/exercises/search?q=${encodeURIComponent(query)}&limit=20&locale=${locale()}`
            : `/api/training/exercises/recent?limit=12&locale=${locale()}`,
        )
      ).items,
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

export const useExerciseHistory = (id: string | undefined) =>
  useQuery({
    queryKey: ["training", "exercise-history", id],
    queryFn: () => api.get<ExerciseHistory>(`/api/training/exercises/${encodeURIComponent(id ?? "")}/history?locale=${locale()}`),
    enabled: id != null,
    staleTime: 60_000,
  });

export const useTrainingDay = (date: string, enabled: boolean) =>
  useQuery({
    queryKey: ["training", "day", date],
    queryFn: () => api.get<TrainingDayDetails>(`/api/training/day/${date}`),
    enabled,
  });

/* Nutrition */

/** One day of the diary. Today and past days come from two endpoints with one shape here. */
export const diaryDayQuery = (date: string = isoDay()) =>
  queryOptions<DiaryDay>({
    queryKey: ["nutrition", "day", date],
    queryFn: async () =>
      date === isoDay()
        ? diaryFromToday(await api.get<NutritionToday>(`/api/nutrition/day?locale=${locale()}`))
        : diaryFromPast(await api.get<NutritionPastDay>(`/api/nutrition/day/${date}?locale=${locale()}`)),
  });
export const useDiaryDay = (date: string = isoDay()) => useQuery({ ...diaryDayQuery(date), placeholderData: keepPreviousData });

export const nutritionTipsQuery = () =>
  queryOptions({
    queryKey: ["nutrition", "tips"],
    queryFn: async () =>
      (await api.get<{ recommendations: NutritionTip[] }>(`/api/nutrition/recommendations?locale=${locale()}`)).recommendations,
  });
export const useNutritionTips = (enabled = true) => useQuery({ ...nutritionTipsQuery(), enabled });

export const waterQuery = (date: string = isoDay()) =>
  queryOptions({
    queryKey: ["nutrition", "water", date],
    queryFn: () => api.get<WaterDay>(`/api/nutrition/water?date=${date}`),
  });
export const useWater = (date: string = isoDay()) => useQuery(waterQuery(date));

export const weightQuery = () => queryOptions({ queryKey: ["nutrition", "weight"], queryFn: () => api.get<WeightInfo>("/api/nutrition/weight") });
export const useWeight = () => useQuery(weightQuery());

export const nutritionStatsQuery = (days: number | "all" = 7) =>
  queryOptions({
    queryKey: ["nutrition", "stats", days],
    queryFn: () => api.get<NutritionStats>(`/api/nutrition/stats?days=${days}`),
  });
export const useNutritionStats = (days: number | "all" = 7, enabled = true) => useQuery({ ...nutritionStatsQuery(days), enabled });

export const useReminders = () => useQuery({ queryKey: ["account", "reminders"], queryFn: () => api.get<Reminders>("/api/reminders") });

export const useWeekBudget = () =>
  useQuery({ queryKey: ["nutrition", "budget"], queryFn: () => api.get<WeekBudget>("/api/nutrition/budget") });

export const useNutritionHeatmap = (enabled = true) =>
  useQuery({
    queryKey: ["nutrition", "heatmap"],
    queryFn: () => recentYears<NutritionHeatmapDay>((year) => `/api/nutrition/heatmap?year=${year}`),
    enabled,
  });

export type ProductSource = "search" | "recent" | "favorites" | "mine";

const PRODUCT_URL: Record<ProductSource, (query: string) => string> = {
  search: (query) => `/api/nutrition/products?q=${encodeURIComponent(query)}&limit=30&locale=${locale()}`,
  recent: () => `/api/nutrition/products/recent?locale=${locale()}`,
  favorites: () => `/api/nutrition/products/favorites?locale=${locale()}`,
  mine: () => `/api/nutrition/products/mine?locale=${locale()}`,
};

export const useProducts = (source: ProductSource, query: string, enabled: boolean) =>
  useQuery({
    queryKey: ["nutrition", "products", source, source === "search" ? query : ""],
    queryFn: async () => (await api.get<{ products: Product[] }>(PRODUCT_URL[source](query))).products,
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

export const useProductSubmission = (productId: number, enabled: boolean) =>
  useQuery({
    queryKey: ["nutrition", "submission", productId],
    queryFn: async () =>
      (await api.get<{ submission: ProductSubmission | null }>(`/api/nutrition/products/${productId}/submission`)).submission,
    enabled,
  });

export const useDishes = (enabled: boolean) =>
  useQuery({
    queryKey: ["nutrition", "dishes"],
    queryFn: async () => (await api.get<{ dishes: Dish[] }>(`/api/nutrition/dishes?limit=50&locale=${locale()}`)).dishes,
    enabled,
  });

/* Recovery */

/** null when nothing has been recorded yet: the server has no snapshot to send. */
export const recoverySnapshotQuery = () =>
  queryOptions({
    queryKey: ["recovery", "snapshot"],
    queryFn: async () => {
      const data = await api.get<RecoverySnapshot | { snapshot: null }>(`/api/recovery/snapshot/${userId()}`);
      return "date" in data ? data : null;
    },
    retry: false,
  });
export const useRecoverySnapshot = () => useQuery(recoverySnapshotQuery());

/** The user's habits with today's ticks. Works before the first snapshot exists. */
export const habitsQuery = () =>
  queryOptions({
    queryKey: ["recovery", "habits"],
    queryFn: () => api.get<Habit[]>(`/api/recovery/habits/user/${userId()}`),
  });
export const useHabits = () => useQuery(habitsQuery());

export const useRecoveryHeatmap = (enabled = true) =>
  useQuery({
    queryKey: ["recovery", "heatmap"],
    queryFn: async () => (await api.get<{ days: RecoveryHeatmapDay[] }>(`/api/recovery/heatmap/${userId()}`)).days,
    enabled,
  });

export const useHabitCatalog = (enabled: boolean) =>
  useQuery({
    queryKey: ["recovery", "catalog"],
    queryFn: () => api.get<HabitCatalogItem[]>("/api/recovery/habits/list"),
    enabled,
    staleTime: 5 * 60_000,
  });

export const useRecoveryDay = (date: string, enabled: boolean) =>
  useQuery({
    queryKey: ["recovery", "day", date],
    queryFn: () => api.get<RecoveryDayDetails>(`/api/recovery/day-details/${userId()}?date=${date}`),
    enabled,
  });

/* Account */

export const useAccount = (enabled = true) =>
  useQuery({
    queryKey: ["account"],
    queryFn: () => api.get<AccountSummary>("/profile/summary"),
    enabled,
    staleTime: 60_000,
  });
