import { useEffect } from 'react';
import type { AppStore } from '@state/index';

/** How often an open app checks whether the date has changed. */
export const DAY_CHECK_MS = 60_000;

/**
 * Starts the new day when the app is left open past midnight, or brought back to the
 * screen on a later day (part 3.5): checks every minute and whenever the app is shown.
 */
export function useDayRefresh(store: AppStore): void {
  useEffect(() => {
    const check = () => {
      if (document.visibilityState !== 'hidden') void store.getState().refreshDay();
    };
    const timer = window.setInterval(check, DAY_CHECK_MS);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, [store]);
}
