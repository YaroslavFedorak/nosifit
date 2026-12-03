import { useEffect } from "react";
import { ApiError, api } from "../../lib/api";
import { chosenBigDays, clearAnswers, finishedAnswers } from "./plan";

/**
 * After sign-up the step goal, the sports and the bigger days picked in the
 * onboarding reach the new account once. The other answers already went in
 * through the sign-up form, which the onboarding filled.
 */
export function useSendAnswers(): void {
  useEffect(() => {
    const answers = finishedAnswers();
    if (!answers) return;
    api
      .post("/profile/onboarding", { steps_goal: answers.steps, sports: answers.sports, big_days: chosenBigDays(answers) })
      .then(clearAnswers)
      .catch((error: unknown) => {
        // A refusal will not change on a retry; a lost connection may.
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) clearAnswers();
      });
  }, []);
}
