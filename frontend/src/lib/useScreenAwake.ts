import { useEffect } from "react";

/**
 * Keeps the screen on while `active`. An aid only: a browser that cannot do it,
 * or refuses (battery saver), dims the screen as usual.
 */
export function useScreenAwake(active: boolean): void {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let ended = false;
    let lock: WakeLockSentinel | null = null;

    const hold = async () => {
      if (document.hidden) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        // The answer may come after the workout was closed or a newer lock was taken.
        if (ended || (lock && !lock.released)) void next.release();
        else lock = next;
      } catch {
        // Refused: nothing to do, and nothing the person needs to know.
      }
    };

    // The browser drops the lock whenever the page is hidden.
    const onVisible = () => void hold();
    void hold();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      ended = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, [active]);
}
