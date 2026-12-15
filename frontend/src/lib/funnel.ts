/**
 * Counts a pre-sign-up step once per tab session (backend/app/services/funnel.py), but only once
 * the visitor has tapped, scrolled or pressed a key: crawlers and link scanners render the
 * onboarding too and never touch it. Steps reached before that wait and go out together.
 */
const ENGAGING = ["pointerdown", "keydown", "wheel"] as const;
const waiting: string[] = [];
let engaged = false;

function engage(event: Event): void {
  if (!event.isTrusted) return;
  engaged = true;
  for (const name of ENGAGING) window.removeEventListener(name, engage, true);
  for (const step of waiting.splice(0)) send(step);
}

export function countStep(step: string): void {
  if (engaged) {
    send(step);
    return;
  }
  if (waiting.length === 0) {
    for (const name of ENGAGING) window.addEventListener(name, engage, { capture: true, passive: true });
  }
  if (!waiting.includes(step)) waiting.push(step);
}

function send(step: string): void {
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
