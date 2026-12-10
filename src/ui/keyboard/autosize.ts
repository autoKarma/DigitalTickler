/**
 * Whether the browser grows a textarea to fit its text by itself (`field-sizing: content`,
 * set in the CSS). Then `autosize` does nothing: measuring forces a layout of the page,
 * which made typing in a long checklist slow (13.3).
 */
export const sizesByItself =
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  CSS.supports('field-sizing', 'content');

/** Grows a textarea to fit its text (for browsers without `field-sizing: content`). */
export function autosize(element: HTMLTextAreaElement | null, native = sizesByItself): void {
  if (!element || native) return;
  element.style.height = 'auto';
  element.style.height = `${String(element.scrollHeight)}px`;
}
