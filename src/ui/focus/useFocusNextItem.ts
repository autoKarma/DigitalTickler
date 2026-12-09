import { useEffect, type RefObject } from 'react';
import { focusables } from './useDialogFocus';

/**
 * Keeps keyboard focus in a list when an item leaves it (11.3, D-181): when the focused
 * item is completed, filed or moved away, focus goes to the same control (`data-half`,
 * e.g. Done or Skip) of the item that takes its place, or of the one before it if it was
 * the last. Only when focus was lost (on the page itself), so it never takes focus from
 * something else, such as a dialog that opened. It also catches focus lost when a dialog
 * opened from the list closes after its item has gone (filed from the folder menu).
 */
export function useFocusNextItem(ref: RefObject<HTMLElement | null>, itemSelector: string): void {
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const items = () => [...root.querySelectorAll<HTMLElement>(itemSelector)];
    let last: { control: HTMLElement; index: number; half: string | null } | null = null;
    let frame = 0;

    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !root.contains(target)) return;
      const list = items();
      const item = list.find((candidate) => candidate.contains(target));
      if (!item) return;
      last = { control: target, index: list.indexOf(item), half: target.dataset.half ?? null };
    };

    const check = () => {
      frame = 0;
      if (!last || last.control.isConnected) return;
      const at = document.activeElement;
      if (at !== null && at !== document.body) return;
      const { index, half } = last;
      last = null;
      const list = items();
      const item = list[Math.min(index, list.length - 1)];
      if (!item) return;
      const same = half === null ? null : item.querySelector<HTMLElement>(`[data-half="${half}"]`);
      (same ?? focusables(item)[0])?.focus({ preventScroll: true });
    };
    const schedule = () => {
      if (last && frame === 0) frame = requestAnimationFrame(check);
    };

    document.addEventListener('focusin', onFocusIn);
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [ref, itemSelector]);
}
