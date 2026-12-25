import { useState } from "react";

/**
 * Whether a page still waits behind its skeleton. Once it has opened it never
 * does again: a part that failed to load is asked for at every return to the
 * page, and what the page shows without it must stay.
 */
export function useOpening(waiting: boolean, failed: boolean): boolean {
  const [opened, setOpened] = useState(false);
  if (!opened && !waiting && !failed) setOpened(true);
  return waiting && !opened;
}
