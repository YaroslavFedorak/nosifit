"use strict";
// The onboarding at /app/start keeps its answers in this browser
// (frontend/src/features/onboarding/plan.ts). The sign-up and
// complete-profile forms start from them, so nothing is asked twice; a field
// the person already filled is left alone.
const STORAGE_KEY = "nosifit.onboarding";
function read() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const data = raw ? JSON.parse(raw) : null;
        return data && typeof data === "object" ? data : null;
    }
    catch {
        return null;
    }
}
const form = document.querySelector("form");
const answers = read();
function fill(name, value) {
    if (!form || (typeof value !== "string" && typeof value !== "number"))
        return;
    const text = String(value);
    const fields = Array.from(form.querySelectorAll(`[name="${name}"]`));
    const first = fields[0];
    if (!first)
        return;
    if (first instanceof HTMLInputElement && first.type === "radio") {
        if (fields.some((field) => field.checked))
            return;
        const match = fields.find((field) => field.value === text);
        if (match)
            match.checked = true;
        return;
    }
    if (first.value)
        return;
    if (first instanceof HTMLSelectElement) {
        if (Array.from(first.options).some((option) => option.value === text))
            first.value = text;
        return;
    }
    const number = Number(text);
    const min = first.min === "" ? -Infinity : Number(first.min);
    const max = first.max === "" ? Infinity : Number(first.max);
    if (!Number.isFinite(number) || number < min || number > max)
        return;
    // The onboarding weighs to 0.1 kg; the field would refuse it as a whole-number step.
    if (!Number.isInteger(number))
        first.step = "0.1";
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
