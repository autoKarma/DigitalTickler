/**
 * The single source of "now" for the app.
 *
 * Domain code never calls `new Date()` or `Date.now()` directly. It receives a
 * `Clock` instead, so tests can pin time to any instant (month ends, DST
 * changes, leap days, …) and move it forward deterministically.
 */
export interface Clock {
  /** The current instant. Returns a new `Date` on every call. */
  now(): Date;
}

/** A clock pinned to a chosen instant, for tests and previews. */
export interface FixedClock extends Clock {
  /** Move the clock forward (or back, with a negative value) by `ms` milliseconds. */
  advanceBy(ms: number): void;
  /** Jump the clock to a new instant. */
  set(instant: Date | string): void;
}

function toEpochMs(instant: Date | string): number {
  const ms = new Date(instant).getTime();
  if (Number.isNaN(ms)) {
    throw new RangeError(`Invalid date: ${String(instant)}`);
  }
  return ms;
}

export function fixedClock(instant: Date | string): FixedClock {
  let current = toEpochMs(instant);
  return {
    now: () => new Date(current),
    advanceBy: (ms) => {
      current += ms;
    },
    set: (next) => {
      current = toEpochMs(next);
    },
  };
}

/** The real wall clock. Only the app's composition root should use this. */
export const systemClock: Clock = {
  now: () => new Date(),
};
