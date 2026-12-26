import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { planDayPayload, savedInDay, savedToday, sessionPayload, withPlan } from "../domain/training";
import { useT } from "../i18n";
import { api } from "../lib/api";
import { bootstrap } from "../lib/bootstrap";
import { isoDay } from "../lib/format";
import { forgetUnanswered, newKey, saveOnce } from "../lib/saveOnce";
import { toast } from "../lib/toast";
import { plansQuery, trainingSessionQuery, trainingSetupQuery } from "./queries";
import type {
  AccountProfile,
  AccountSummary,
  Dish,
  FoodUnit,
  Habit,
  InjuryArea,
  LoggedExercise,
  MealCategory,
  NewProduct,
  NewSportActivity,
  Plan,
  PlanDraft,
  PlanEntry,
  Product,
  ProductSubmission,
  ReminderKind,
  ReminderSettings,
  Reminders,
  SavedSession,
  TrainingDayDetails,
  TrainingSetup,
  Weekday,
} from "./types";

type Root = "dashboard" | "training" | "nutrition" | "recovery" | "account" | "steps";

const refresh = (client: QueryClient, ...roots: Root[]): Promise<unknown> =>
  Promise.all(roots.map((root) => client.invalidateQueries({ queryKey: [root] })));

/** Shared by the mutations: refresh what changed and say so when it failed. */
function useDefaults(...roots: Root[]) {
  const client = useQueryClient();
  const { t } = useT();
  return {
    onSuccess: () => refresh(client, ...roots, "dashboard"),
    onError: () => toast(t("common.failed"), "error"),
  };
}

/** For what is added: a save that failed may have gone through, so the screen shows what the server has now. */
function useAddDefaults(...roots: Root[]) {
  const defaults = useDefaults(...roots);
  return {
    ...defaults,
    onError: () => {
      defaults.onError();
      void defaults.onSuccess();
    },
  };
}

const locale = (): string => bootstrap.locale;

/* Training */

export function useAddSportActivity() {
  return useMutation({
    mutationFn: (input: NewSportActivity) => saveOnce("sport", input, (key) => api.post("/api/sports/activities", { ...input, client_key: key })),
    ...useAddDefaults("training"),
  });
}

export function useDeleteSportActivity() {
  return useMutation({
    mutationFn: (id: number) => {
      forgetUnanswered("sport");
      return api.del(`/api/sports/activities/${id}`);
    },
    ...useDefaults("training"),
  });
}

/** One day's steps; 0 clears the day. */
export function useSetSteps() {
  return useMutation({
    mutationFn: ({ date, steps }: { date: string; steps: number }) => api.put(`/api/steps/${date}`, { steps }),
    ...useDefaults("steps"),
  });
}

export function useSaveStepsGoal() {
  const client = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (goal: number) => api.post<{ status: string; account: AccountSummary }>("/profile/onboarding", { steps_goal: goal }),
    onSuccess: (data) => {
      if (data?.account) client.setQueryData(["account"], data.account);
      return refresh(client, "steps");
    },
    onError: () => toast(t("common.failed"), "error"),
  });
}

/** A message the Telegram bot sends on a schedule; the interface language is used until the bot reports its own. */
export function useSaveReminder() {
  const client = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ kind, settings }: { kind: ReminderKind; settings: ReminderSettings }) =>
      api.put<ReminderSettings>(`/api/reminders/${kind}`, { ...settings, locale: bootstrap.locale }),
    onSuccess: (saved, { kind }) =>
      client.setQueryData<Reminders>(["account", "reminders"], (old) => (old ? { ...old, [kind]: saved } : old)),
    onError: () => {
      toast(t("common.failed"), "error");
      return client.invalidateQueries({ queryKey: ["account", "reminders"] });
    },
  });
}

/** The weekdays (0 = Monday) that get a bigger share of the week's calories. */
export function useSaveBigDays() {
  const client = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (days: number[]) => api.post<{ status: string; account: AccountSummary }>("/profile/onboarding", { big_days: days }),
    onSuccess: (data) => {
      if (data?.account) client.setQueryData(["account"], data.account);
      return refresh(client, "nutrition");
    },
    onError: () => toast(t("common.failed"), "error"),
  });
}

/** The sports that get a tab in Training; saved on the profile. */
export function useSaveSports() {
  const client = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (sports: string[]) => api.post<{ status: string; account: AccountSummary }>("/profile/onboarding", { sports }),
    onSuccess: (data) => {
      if (data?.account) client.setQueryData(["account"], data.account);
    },
    onError: () => toast(t("common.failed"), "error"),
  });
}

interface WorkoutSave {
  sessionId: number | null;
  /** The day of the workout; without one it is a workout of today. */
  date?: string;
  /** The day a workout of today was started on: saved again after midnight, it is still the same one. */
  startedOn?: string;
  exercises: LoggedExercise[];
}

/**
 * What a new workout is called until the server has given it an id. A save may
 * go through and only its answer get lost: sent again under the same key, the
 * workout is updated instead of added twice. Every day has a key of its own, or
 * tomorrow's workout would replace the one whose answer was lost today.
 */
const workoutKeys = new Map<string, string>();
const keySlot = ({ date, startedOn }: WorkoutSave): string => date ?? `today ${startedOn}`;

function workoutKey(workout: WorkoutSave): string {
  const slot = keySlot(workout);
  const key = workoutKeys.get(slot) ?? newKey();
  workoutKeys.set(slot, key);
  return key;
}

/** The lists a workout is edited from: today's and those of the days in the history. */
const workoutLists = {
  queryKey: ["training"],
  predicate: ({ queryKey }: { queryKey: readonly unknown[] }) => queryKey[1] === "session" || queryKey[1] === "day",
};

/** Saves a whole workout from today's list or from that of a `day` in the history. */
export function useSaveSession(list: "today" | "day") {
  const client = useQueryClient();
  const defaults = useDefaults("training", "recovery");
  // A save sends the whole list back, so none may be edited as it was before this one.
  const forgetOtherLists = () => client.removeQueries({ ...workoutLists, type: "inactive" });
  return useMutation({
    mutationFn: (workout: WorkoutSave) =>
      api.post<SavedSession>("/api/training/sessions/complete", sessionPayload(workout.sessionId, workoutKey(workout), workout.exercises, workout.date)),
    onSuccess: (saved, sent) => {
      workoutKeys.delete(keySlot(sent));
      // Shown from here and not only from the refresh, which may fail.
      if (list === "today") client.setQueryData(trainingSessionQuery().queryKey, savedToday(saved, sent.exercises));
      else client.setQueryData<TrainingDayDetails>(["training", "day", sent.date], (day) => day && savedInDay(day, saved, sent.sessionId, sent.exercises));
      forgetOtherLists();
      void defaults.onSuccess();
    },
    // The save may have gone through all the same: read what the server has now.
    onError: () => {
      defaults.onError();
      forgetOtherLists();
      void client.invalidateQueries(workoutLists);
    },
  });
}

/*
 * A plan's day and the training setup are saved whole, from what the screen
 * shows. So the answer goes to the screen at once and not only through the
 * refresh: that one may fail, and the next save would undo this one.
 */

export function useSavePlan() {
  const client = useQueryClient();
  const defaults = useAddDefaults("training");
  return useMutation({
    mutationFn: (input: { id?: number; name?: string; days?: Partial<Record<Weekday, PlanEntry[]>>; active?: boolean }) => {
      const body = {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.active !== undefined ? { is_active: input.active } : {}),
        ...(input.days
          ? { days: Object.fromEntries(Object.entries(input.days).map(([key, entries]) => [key, planDayPayload(entries ?? [])])) }
          : {}),
      };
      if (input.id) return api.put<Plan>(`/api/training/plans/${input.id}`, body);
      return saveOnce("plan", body, (key) => api.post<Plan>("/api/training/plans", { ...body, client_key: key }));
    },
    ...defaults,
    onSuccess: (saved) => {
      client.setQueryData(plansQuery().queryKey, (plans) => plans && withPlan(plans, saved));
      void defaults.onSuccess();
    },
  });
}

export function useSaveTrainingSetup() {
  const client = useQueryClient();
  const defaults = useDefaults("training");
  return useMutation({
    mutationFn: (input: { equipment: string[]; injuries: InjuryArea[] }) => api.put<TrainingSetup>("/api/training/setup", input),
    ...defaults,
    onSuccess: (saved) => {
      client.setQueryData(trainingSetupQuery().queryKey, saved);
      void defaults.onSuccess();
    },
  });
}

export function useDeletePlan() {
  const client = useQueryClient();
  const defaults = useDefaults("training");
  return useMutation({
    mutationFn: (id: number) => {
      forgetUnanswered("plan");
      return api.del(`/api/training/plans/${id}`);
    },
    ...defaults,
    onSuccess: (_answer, id) => {
      client.setQueryData(plansQuery().queryKey, (plans) => plans?.filter((plan) => plan.id !== id));
      void defaults.onSuccess();
    },
  });
}

/** A recommended week as an unsaved draft; the caller saves it as a plan. */
export function useGeneratePlan() {
  const { t } = useT();
  return useMutation({
    mutationFn: (trainingDays: number) => api.post<PlanDraft>("/api/training/plans/generate", { training_days: trainingDays }),
    onError: () => toast(t("common.failed"), "error"),
  });
}

/** Records the planned workout of a weekday as done. Repeating it is safe. */
export function useCompletePlanDay() {
  const client = useQueryClient();
  const defaults = useDefaults("training", "recovery");
  return useMutation({
    mutationFn: ({ planId, day }: { planId: number; day: Weekday }) => api.post(`/api/training/plans/${planId}/days/${day}/complete`),
    ...defaults,
    // Recorded with only the answer lost, it must not be started once more.
    onError: () => {
      defaults.onError();
      void client.invalidateQueries(workoutLists);
    },
  });
}

/* Nutrition */

export interface FoodLine {
  productId: number;
  amount: number;
  unit: FoodUnit;
}

export function useLogFood() {
  return useMutation({
    mutationFn: (input: { category: MealCategory; date?: string; items?: FoodLine[]; dishId?: number }) =>
      // The day is part of the content even when it is today: after midnight the same food is another entry.
      saveOnce("food", { ...input, date: input.date ?? isoDay() }, (key) =>
        api.post<{ ids: number[] }>("/api/nutrition/log", {
          client_key: key,
          category: input.category,
          locale: locale(),
          ...(input.date ? { date: input.date } : {}),
          ...(input.dishId != null ? { dish_id: input.dishId } : {}),
          ...(input.items ? { items: input.items.map((item) => ({ product_id: item.productId, amount: item.amount, unit: item.unit })) } : {}),
        }),
      ),
    ...useAddDefaults("nutrition"),
  });
}

export function useUpdateEntry() {
  return useMutation({
    mutationFn: (input: { id: number; amount: number; unit: FoodUnit }) =>
      api.patch(`/api/nutrition/entries/${input.id}`, { amount: input.amount, unit: input.unit, locale: locale() }),
    ...useDefaults("nutrition"),
  });
}

export function useDeleteEntry() {
  return useMutation({
    mutationFn: (id: number) => {
      forgetUnanswered("food", "copy");
      return api.del(`/api/nutrition/entries/${id}`);
    },
    ...useDefaults("nutrition"),
  });
}

export function useCopyYesterday() {
  return useMutation({
    mutationFn: () => saveOnce("copy", isoDay(), (key) => api.post("/api/nutrition/copy-yesterday", { client_key: key })),
    ...useAddDefaults("nutrition"),
  });
}

export function useAddWater() {
  return useMutation({
    mutationFn: ({ liters, date }: { liters: number; date?: string }) =>
      saveOnce("water", { liters, date: date ?? isoDay() }, (key) => api.post("/api/nutrition/water", { amount: liters, client_key: key, ...(date ? { date } : {}) })),
    ...useAddDefaults("nutrition"),
  });
}

/** Saves today's weighing or, with a date, a past day's. */
export function useSetWeight() {
  return useMutation({
    mutationFn: ({ kg, date }: { kg: number; date?: string }) => api.post("/api/nutrition/weight", { weight: kg, ...(date ? { date } : {}) }),
    ...useDefaults("nutrition", "account"),
  });
}

export function useDeleteWeight() {
  return useMutation({
    mutationFn: (date: string) => api.del(`/api/nutrition/weight/${date}`),
    ...useDefaults("nutrition", "account"),
  });
}

export function useCreateProduct() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (product: NewProduct) => api.post<Product>("/api/nutrition/products", { ...product, locale: locale() }),
    onSuccess: () => refresh(client, "nutrition"),
  });
}

/** Suggest an own barcode product for the shared catalog; the owner reviews it by hand. */
export function useSubmitProduct() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (productId: number) =>
      (await api.post<{ submission: ProductSubmission }>(`/api/nutrition/products/${productId}/submit`)).submission,
    onSuccess: (submission, productId) => client.setQueryData(["nutrition", "submission", productId], submission),
  });
}

export function useDeleteProduct() {
  return useMutation({
    mutationFn: (id: number) => api.del(`/api/nutrition/products/${id}`),
    ...useDefaults("nutrition"),
  });
}

export function useFavorite() {
  const client = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, favorite }: { id: number; favorite: boolean }) =>
      api.post<Product>(`/api/nutrition/products/${id}/favorite`, { favorite, locale: locale() }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["nutrition", "products"] }),
    onError: () => toast(t("common.failed"), "error"),
  });
}

export function useCreateDish() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; items: FoodLine[] }) =>
      api.post<Dish>("/api/nutrition/dishes", {
        name: input.name,
        locale: locale(),
        items: input.items.map((item) => ({ product_id: item.productId, amount: item.amount, unit: item.unit })),
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["nutrition", "dishes"] }),
  });
}

export function useDeleteDish() {
  const client = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (id: number) => api.del(`/api/nutrition/dishes/${id}`),
    onSuccess: () => client.invalidateQueries({ queryKey: ["nutrition", "dishes"] }),
    onError: () => toast(t("common.failed"), "error"),
  });
}

export function useImportBarcode() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      api.post<{ product: Product }>(`/api/nutrition/products/barcode/${encodeURIComponent(code)}/import`, { locale: locale() }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["nutrition", "products"] }),
  });
}

/* Recovery */

export function useLogSleep() {
  return useMutation({
    mutationFn: ({ start, end }: { start: Date; end: Date }) =>
      api.post("/api/recovery/sleep", { sleep_start: start.toISOString(), sleep_end: end.toISOString() }),
    ...useDefaults("recovery"),
  });
}

/** Ticks a habit at once and rolls back if the server says no. */
export function useToggleHabit() {
  const client = useQueryClient();
  const { t } = useT();
  const key = ["recovery", "habits"];
  return useMutation({
    mutationFn: (habit: Habit) =>
      habit.completed
        ? api.del(`/api/recovery/habits/logs/${habit.user_habit_id}`)
        : api.post("/api/recovery/habits/logs", { user_habit_id: habit.user_habit_id }),
    onMutate: async (habit) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<Habit[]>(key);
      if (previous) {
        client.setQueryData<Habit[]>(
          key,
          previous.map((item) => (item.user_habit_id === habit.user_habit_id ? { ...item, completed: !item.completed } : item)),
        );
      }
      return { previous };
    },
    onError: (_error, _habit, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
      toast(t("common.failed"), "error");
    },
    onSettled: () => refresh(client, "recovery", "dashboard"),
  });
}

export function useAddHabit() {
  return useMutation({
    mutationFn: (habitId: number) => api.post(`/api/recovery/habits/add/${habitId}`),
    ...useDefaults("recovery"),
  });
}

export function useRemoveHabit() {
  return useMutation({
    mutationFn: (userHabitId: number) => api.del(`/api/recovery/habits/${userHabitId}`),
    ...useDefaults("recovery"),
  });
}

/* Account */

export type ProfileInput = Omit<AccountProfile, "weight" | "wants_nutrition" | "wants_recovery" | "steps_goal" | "sports" | "big_days"> & {
  username: string;
  /** Only when it was changed: a changed weight is recorded as today's weighing. */
  weight?: number | null;
};

const text = (value: string | number | null): string => (value == null ? "" : String(value));

/** Saves the profile through the form route; the nutrition targets are recalculated on the server. */
export function useUpdateProfile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ProfileInput) =>
      api.postForm<{ status: string; account: AccountSummary }>("/profile/update_full", {
        username: input.username,
        age: text(input.age),
        height: text(input.height),
        ...(input.weight !== undefined ? { weight: text(input.weight) } : {}),
        workouts_per_week: text(input.workouts_per_week),
        gender: text(input.gender),
        activity: text(input.activity),
        goal: text(input.goal),
        experience: text(input.experience),
        training_location: text(input.training_location),
      }),
    onSuccess: (data) => {
      if (data?.account) client.setQueryData(["account"], data.account);
      return refresh(client, "nutrition", "dashboard");
    },
  });
}

/** Which modules the user wants. The other two fields of the route are sent back unchanged. */
export function useSaveModules() {
  const client = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (input: { training_location: string | null; wants_nutrition: boolean; wants_recovery: boolean }) =>
      api.post("/api/onboarding/profile", { ...input, training_location: input.training_location ?? "home" }),
    onSuccess: () => refresh(client, "account"),
    onError: () => toast(t("common.failed"), "error"),
  });
}

export const useChangePassword = () =>
  useMutation({
    mutationFn: (input: { current: string; next: string }) =>
      api.postForm("/profile/change_password", { current_password: input.current, new_password: input.next, confirm_password: input.next }),
  });

export const useRequestEmailChange = () =>
  useMutation({
    mutationFn: (input: { email: string; password: string }) => api.post("/profile/change_email", { new_email: input.email, password: input.password }),
  });

export function useConfirmEmailChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => api.post("/profile/confirm_email", { code }),
    onSuccess: () => refresh(client, "account"),
  });
}

export function useDisconnectProvider() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (provider: "google" | "github") => api.postForm("/profile/oauth_disconnect", { provider }),
    onSuccess: () => refresh(client, "account"),
  });
}

export const useTelegramCode = () => useMutation({ mutationFn: () => api.post("/profile/telegram/disconnect/request") });

export function useDisconnectTelegram() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (proof: { password?: string; code?: string }) => api.post("/profile/telegram/disconnect", proof),
    onSuccess: () => refresh(client, "account"),
  });
}

export const useDeleteAccountCode = () => useMutation({ mutationFn: () => api.post("/profile/delete/request") });

export const useDeleteAccountConfirm = () => useMutation({ mutationFn: (code: string) => api.post("/profile/delete/confirm", { code }) });

export const useDeleteAccount = () =>
  useMutation({
    mutationFn: (input: { email: string; password: string }) => api.post("/profile/delete/final", input),
  });
