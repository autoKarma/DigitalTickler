import { act, fireEvent, screen } from '@testing-library/react';
import { vi } from 'vitest';

/**
 * Carries the card (or whatever `from` is) the way a mouse would and, once the folders
 * have slid out, onto `folder`. jsdom has no layout, so the folder is given a box under
 * the pointer. Returns the drop.
 */
export async function carry(from: Element, folder?: string) {
  const box = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const aimed =
      folder !== undefined &&
      this.getAttribute('aria-label') === `File in ${folder}` &&
      this.closest('[role="dialog"]') !== null;
    return aimed ? new DOMRect(300, 300, 100, 40) : new DOMRect(0, 0, 0, 0);
  });
  fireEvent.mouseDown(from, { button: 0, clientX: 10, clientY: 10 });
  fireEvent.mouseMove(document, { clientX: 30, clientY: 30 });
  const menu = await screen.findByRole('dialog');
  if (folder !== undefined) {
    // Let the folders be measured where they are, then move over the aimed one.
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    fireEvent.mouseMove(document, { clientX: 340, clientY: 310 });
    fireEvent.mouseMove(document, { clientX: 350, clientY: 320 });
  }
  return {
    menu,
    drop: async () => {
      fireEvent.mouseUp(document, { clientX: 350, clientY: 320 });
      box.mockRestore();
      // dnd-kit stops clicks for 50 ms after a drop; let that pass before the next test.
      await act(() => new Promise((resolve) => setTimeout(resolve, 60)));
    },
  };
}
