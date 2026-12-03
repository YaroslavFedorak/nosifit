// The onboarding at /app/start keeps its answers in this browser
// (frontend/src/features/onboarding/plan.ts). The sign-up and
// complete-profile forms start from them, so nothing is asked twice; a field
// the person already filled is left alone.

const STORAGE_KEY = "nosifit.onboarding";

interface Answers {
    goal?: unknown;
    sex?: unknown;
    age?: unknown;
    height?: unknown;
    weight?: unknown;
    activity?: unknown;
    workouts?: unknown;
}

function read(): Answers | null {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const data: unknown = raw ? JSON.parse(raw) : null;
        return data && typeof data === "object" ? (data as Answers) : null;
    } catch {
        return null;
    }
}

const form = document.querySelector<HTMLFormElement>("form");
const answers = read();

function fill(name: string, value: unknown): void {
    if (!form || (typeof value !== "string" && typeof value !== "number")) return;
    const text = String(value);
    const fields = Array.from(form.querySelectorAll<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`));
    const first = fields[0];
    if (!first) return;

    if (first instanceof HTMLInputElement && first.type === "radio") {
        if (fields.some((field) => (field as HTMLInputElement).checked)) return;
        const match = fields.find((field) => field.value === text) as HTMLInputElement | undefined;
        if (match) match.checked = true;
        return;
    }
    if (first.value) return;
    if (first instanceof HTMLSelectElement) {
        if (Array.from(first.options).some((option) => option.value === text)) first.value = text;
        return;
    }
    const number = Number(text);
    const min = first.min === "" ? -Infinity : Number(first.min);
    const max = first.max === "" ? Infinity : Number(first.max);
    if (!Number.isFinite(number) || number < min || number > max) return;
    // The onboarding weighs to 0.1 kg; the field would refuse it as a whole-number step.
    if (!Number.isInteger(number)) first.step = "0.1";
    first.value = text;
}

if (form && answers) {
    fill("goal", answers.goal);
    fill("gender", answers.sex);
    fill("age", answers.age);
    fill("height", answers.height);
    fill("weight", typeof answers.weight === "number" ? Math.round(answers.weight * 10) / 10 : answers.weight);
    fill("activity", answers.activity);
    fill("workouts_per_week", answers.workouts);
    fill("workouts", answers.workouts);
}
