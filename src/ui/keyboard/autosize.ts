/** Grows a textarea to fit its text (for browsers without `field-sizing: content`). */
export function autosize(element: HTMLTextAreaElement | null): void {
  if (!element) return;
  element.style.height = 'auto';
  element.style.height = `${String(element.scrollHeight)}px`;
}
