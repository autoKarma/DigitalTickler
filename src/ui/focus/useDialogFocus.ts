import { useEffect, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The elements Tab can reach inside `root`, in order. */
export function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => !el.closest('[inert], [aria-hidden="true"]'),
  );
}

/**
 * Focus for a dialog (11.3, D-181): while `active`, it takes focus, Tab and Shift+Tab stay
 * inside it, and when it closes, focus goes back to where it was (if that is still there;
 * otherwise the page decides, e.g. the next card).
 */
export function useDialogFocus(ref: RefObject<HTMLElement | null>, active = true): void {
  useEffect(() => {
    if (!active) return undefined;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const node = ref.current;
    node?.focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      const dialog = ref.current;
      if (event.key !== 'Tab' || !dialog) return;
      const items = focusables(dialog);
      const first = items[0];
      const last = items.at(-1);
      if (!first || !last) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const at = document.activeElement;
      const inside = at instanceof Node && dialog.contains(at);
      if (event.shiftKey && (at === first || at === dialog || !inside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (at === last || !inside)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      const at = document.activeElement;
      const lost = at === null || at === document.body || (node?.contains(at) ?? false);
      if (before?.isConnected && lost) before.focus({ preventScroll: true });
    };
  }, [ref, active]);
}
