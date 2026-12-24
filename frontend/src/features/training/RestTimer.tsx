import { Minus, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useT } from "../../i18n";
import { clamp, clock } from "../../lib/format";
import { Button, IconButton } from "../../ui/Button";

const KEY = "nosifit.rest";
const STEP = 15;
const MIN = 15;
const MAX = 600;

function savedRest(): number {
  try {
    const value = Number(localStorage.getItem(KEY));
    return Number.isFinite(value) && value >= MIN ? clamp(value, MIN, MAX) : 90;
  } catch {
    return 90;
  }
}

/**
 * The pause between two sets. It counts to a moment in time, not in ticks, so
 * it stays right while the phone is locked. A changed length is kept for the
 * next pause.
 */
export function RestTimer({ onDone }: { onDone: () => void }) {
  const { t } = useT();
  const [length, setLength] = useState(savedRest);
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const left = Math.ceil((startedAt + length * 1000 - now) / 1000);
  const over = left <= 0;

  useEffect(() => {
    if (over) {
      navigator.vibrate?.(200);
      return;
    }
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [over]);

  const change = (by: number) => {
    const next = clamp(length + by, MIN, MAX);
    setLength(next);
    setNow(Date.now());
    try {
      localStorage.setItem(KEY, String(next));
    } catch {
      // Private mode: the length lasts for this pause only.
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-card bg-paper-3 px-4 py-3">
      <div>
        <p className="text-sm text-muted" role="status">
          {over ? t("rest.over") : t("rest.title")}
        </p>
        <p className="figure text-2xl" role="timer" aria-live="off">
          {clock(left)}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <IconButton tonal label={t("rest.less", { n: STEP })} disabled={over || length <= MIN} onClick={() => change(-STEP)}>
          <Minus size={18} />
        </IconButton>
        <IconButton tonal label={t("rest.more", { n: STEP })} disabled={length >= MAX} onClick={() => change(STEP)}>
          <Plus size={18} />
        </IconButton>
        <Button onClick={onDone}>{over ? t("common.close") : t("rest.skip")}</Button>
      </div>
    </div>
  );
}
