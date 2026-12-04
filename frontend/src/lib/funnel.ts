/** Counts a pre-sign-up step once per tab session (backend/app/services/funnel.py). */
export function countStep(step: string): void {
  const key = `nf-funnel:${step}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    // Storage can be off (private mode); counting twice is the lesser harm.
  }
  void fetch("/funnel", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ step }),
    keepalive: true,
  }).catch(() => undefined);
}
