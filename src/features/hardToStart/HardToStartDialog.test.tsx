import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCard } from '@domain/model';
import { testCtx } from '../../test/db';
import { HardToStartDialog } from './HardToStartDialog';
import { stepTitles } from './stepTitles';

afterEach(() => {
  window.location.hash = '';
});

const card = { ...createCard({ categoryId: 'oneTime', title: 'Do taxes' }, testCtx()), id: 'c1' };

describe('HardToStartDialog (WL 8.10, D-170)', () => {
  it('asks the question with the three choices', () => {
    render(<HardToStartDialog card={card} afterSkips={3} onClose={vi.fn()} />);
    const dialog = screen.getByRole('dialog', { name: 'This task looks hard to start.' });
    expect(dialog).toHaveTextContent('“Do taxes”');
    expect(dialog).toHaveTextContent('Want to break it into smaller tasks?');
    // (It fades in, so jsdom sees it at opacity 0: check it's there, not "visible".)
    expect(screen.getByRole('button', { name: 'No, just skip' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Yes, make it a project' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Yes, make it a series of tasks' }),
    ).toBeInTheDocument();
  });

  it('says after how many skips it asks, with a link to change it (D-171)', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<HardToStartDialog card={card} afterSkips={5} onClose={onClose} />);
    expect(screen.getByRole('dialog')).toHaveTextContent('Asked after 5 skips ·');
    const change = screen.getByRole('link', { name: 'Change when this is asked' });
    expect(change).toHaveAttribute('href', '#/settings/nudges');
    await user.click(change);
    expect(onClose).toHaveBeenCalled();
  });

  it('"No, just skip" and Escape close it', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<HardToStartDialog card={card} afterSkips={3} onClose={onClose} />);
    await user.click(screen.getByRole('button', { name: 'No, just skip' }));
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('a project opens the card’s editor as a project; a series opens the steps', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const { rerender } = render(<HardToStartDialog card={card} afterSkips={3} onClose={onClose} />);
    await user.click(screen.getByRole('button', { name: 'Yes, make it a project' }));
    expect(window.location.hash).toBe('#/card/c1/project');
    rerender(<HardToStartDialog card={{ ...card }} afterSkips={3} onClose={onClose} />);
    await user.click(screen.getByRole('button', { name: 'Yes, make it a series of tasks' }));
    expect(window.location.hash).toBe('#/card/c1/steps');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('shows nothing without a card', () => {
    render(<HardToStartDialog card={null} afterSkips={3} onClose={vi.fn()} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('stepTitles', () => {
  it('keeps one title per non-empty line, trimmed', () => {
    expect(stepTitles(' Find forms \n\n  \nCall accountant')).toEqual([
      'Find forms',
      'Call accountant',
    ]);
    expect(stepTitles('')).toEqual([]);
  });
});
