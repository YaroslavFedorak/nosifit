import { ApiError } from "./api";

/** The kinds of saves that add something, so that a repeat would add it twice. */
type SaveKind = "food" | "copy" | "water" | "sport" | "plan";

/** A try after this long is meant as a new entry, not as a repeat. */
const REPEAT_WITHIN_MS = 10 * 60 * 1000;

const unanswered = new Map<SaveKind, Map<string, { key: string; at: number }>>();

export const newKey = (): string => crypto.getRandomValues(new Uint32Array(4)).join("-");

/** Below 500 the server has refused the save; otherwise it may have stored it. */
const mayBeStored = (error: unknown): boolean => !(error instanceof ApiError) || error.status >= 500;

/**
 * Sends a save under a key the server recognises. A save may go through and
 * only its answer get lost: the same content sent again soon after goes out
 * under the same key and is not stored twice. After an answer the key is never
 * used again, so a second glass of water is a second glass.
 */
export async function saveOnce<T>(kind: SaveKind, content: unknown, send: (key: string) => Promise<T>): Promise<T> {
  const slot = JSON.stringify(content);
  const slots = unanswered.get(kind) ?? new Map<string, { key: string; at: number }>();
  unanswered.set(kind, slots);

  const earlier = slots.get(slot);
  // Water is one running total: once it was changed otherwise, the same glass again is a new one.
  if (kind === "water") slots.clear();
  else slots.delete(slot);
  const key = earlier && Date.now() - earlier.at < REPEAT_WITHIN_MS ? earlier.key : newKey();
  try {
    return await send(key);
  } catch (error) {
    if (mayBeStored(error)) slots.set(slot, { key, at: Date.now() });
    throw error;
  }
}

/** After something was taken back, adding the same again is a new entry. */
export function forgetUnanswered(...kinds: SaveKind[]): void {
  for (const kind of kinds) unanswered.delete(kind);
}
