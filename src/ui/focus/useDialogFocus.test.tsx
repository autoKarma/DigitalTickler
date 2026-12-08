import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { focusables, useDialogFocus } from './useDialogFocus';

function Dialog({
  onClose,
  empty = false,
  hidden = false,
}: {
  onClose: () => void;
  empty?: boolean;
  hidden?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref);
  return (
    <div ref={ref} role="dialog" aria-label="Folders" tabIndex={-1}>
      {!empty && (
        <>
          <button type="button">Monday</button>
          <button type="button" disabled>
            Tuesday
          </button>
          {hidden && (
            <div aria-hidden="true">
              <button type="button">Hidden</button>
            </div>
          )}
          <button type="button" onClick={onClose}>
            Close
          </button>
        </>
      )}
    </div>
  );
}

function Page({ empty = false }: { empty?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
      >
        Skip
      </button>
      <button type="button">Other</button>
      {open && (
        <Dialog
          empty={empty}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

describe('useDialogFocus (D-181)', () => {
  it('takes focus, keeps Tab inside, and gives focus back when it closes', async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole('button', { name: 'Skip' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveFocus();

    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Monday' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Monday' })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Skip' })).toHaveFocus();
  });

  it('keeps focus on a dialog with nothing to Tab to', async () => {
    render(<Page empty />);
    await userEvent.click(screen.getByRole('button', { name: 'Skip' }));
    await userEvent.tab();
    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  it('lists only what Tab can reach', () => {
    render(<Dialog onClose={() => undefined} hidden />);
    expect(focusables(screen.getByRole('dialog')).map((b) => b.textContent)).toEqual([
      'Monday',
      'Close',
    ]);
  });
});
