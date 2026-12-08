import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useScreenFocus } from './useScreenFocus';

function Screen({ name, focusTitle = false }: { name: string; focusTitle?: boolean }) {
  useScreenFocus(name);
  return (
    <>
      <header>
        <a href="#/">Today</a>
      </header>
      <main>
        <h1>{name}</h1>
        {focusTitle && <input aria-label="Title" ref={(el) => el?.focus()} />}
      </main>
    </>
  );
}

async function frames() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
}

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'checkVisibility');
});

describe('useScreenFocus (D-181)', () => {
  it('leaves the first screen alone, then focuses the heading of each new one', async () => {
    const { rerender } = render(<Screen name="Today" />);
    await frames();
    expect(document.body).toHaveFocus();
    screen.getByRole('link', { name: 'Today' }).focus();
    rerender(<Screen name="Settings" />);
    await frames();
    const heading = screen.getByRole('heading', { name: 'Settings' });
    expect(heading).toHaveFocus();
    expect(heading).toHaveAttribute('tabindex', '-1');
  });

  it('leaves focus where the new screen put it', async () => {
    const { rerender } = render(<Screen name="Today" />);
    rerender(<Screen name="New card" focusTitle />);
    await frames();
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveFocus();
  });

  it('doesn’t count focus left on the old screen while it is hidden', async () => {
    // The old screen stays in the page, hidden, while the next one loads.
    // jsdom has no checkVisibility: stand in for the browser's.
    Object.defineProperty(Element.prototype, 'checkVisibility', {
      configurable: true,
      value(this: Element) {
        return this.closest('[data-leaving]') === null;
      },
    });
    function Shell({ name }: { name: string }) {
      return (
        <>
          {name !== 'Today' && (
            <div data-leaving>
              <button type="button">Edit Pay rent</button>
            </div>
          )}
          <Screen name={name} />
        </>
      );
    }
    const { rerender } = render(<Shell name="Today" />);
    rerender(<Shell name="Edit card" />);
    screen.getByRole('button', { name: 'Edit Pay rent' }).focus();
    await frames();
    expect(screen.getByRole('heading', { name: 'Edit card' })).toHaveFocus();
  });
});
