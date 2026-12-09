import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { useFocusNextItem } from './useFocusNextItem';

function List({ initial }: { initial: string[] }) {
  const [items, setItems] = useState(initial);
  const ref = useRef<HTMLUListElement>(null);
  useFocusNextItem(ref, ':scope > li');
  const remove = (item: string) => {
    setItems((all) => all.filter((i) => i !== item));
  };
  return (
    <>
      <ul ref={ref}>
        {items.map((item) => (
          <li key={item}>
            <button
              type="button"
              data-half="done"
              onClick={() => {
                remove(item);
              }}
            >
              Done: {item}
            </button>
            <button
              type="button"
              data-half="skip"
              onClick={() => {
                remove(item);
              }}
            >
              Skip: {item}
            </button>
          </li>
        ))}
      </ul>
      <button type="button">Elsewhere</button>
    </>
  );
}

/** Lets the hook's MutationObserver and animation frame run. */
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
}

describe('useFocusNextItem (D-181)', () => {
  it('moves focus to the same half of the card that takes the removed card’s place', async () => {
    render(<List initial={['Pay rent', 'Call mom', 'Buy stamps']} />);
    await userEvent.click(screen.getByRole('button', { name: 'Skip: Call mom' }));
    await settle();
    expect(screen.getByRole('button', { name: 'Skip: Buy stamps' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Done: Pay rent' }));
    await settle();
    expect(screen.getByRole('button', { name: 'Done: Buy stamps' })).toHaveFocus();
  });

  it('goes to the card before when the last one leaves, and lets go when none are left', async () => {
    render(<List initial={['Pay rent', 'Call mom']} />);
    await userEvent.click(screen.getByRole('button', { name: 'Done: Call mom' }));
    await settle();
    expect(screen.getByRole('button', { name: 'Done: Pay rent' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Done: Pay rent' }));
    await settle();
    expect(document.body).toHaveFocus();
  });

  it('never takes focus from something else that has it', async () => {
    render(<List initial={['Pay rent', 'Call mom']} />);
    const done = screen.getByRole('button', { name: 'Done: Pay rent' });
    done.focus();
    screen.getByRole('button', { name: 'Elsewhere' }).focus();
    fireEvent.click(done); // removed while focus is elsewhere
    expect(done).not.toBeInTheDocument();
    await settle();
    expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus();
  });
});
