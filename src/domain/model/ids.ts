import type { Clock } from '../clock';

/** Makes a new unique id. Injected, so tests get predictable ids. */
export type IdGenerator = () => string;

/** Everything a factory needs from the outside world. */
export interface ModelContext {
  clock: Clock;
  newId: IdGenerator;
}

/** An ISO 8601 instant (UTC), e.g. `2026-12-02T10:00:00.000Z`. */
export type Timestamp = string;

/** Random UUIDs, for the running app. */
export function randomIds(): IdGenerator {
  return () => globalThis.crypto.randomUUID();
}

/** `prefix-1`, `prefix-2`, …, for tests and previews. */
export function sequentialIds(prefix = 'id'): IdGenerator {
  let n = 0;
  return () => `${prefix}-${String(++n)}`;
}

export function timestamp(clock: Clock): Timestamp {
  return clock.now().toISOString();
}
