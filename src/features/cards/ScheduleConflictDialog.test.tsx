import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createCard, localDate as d, type Card, type RecurrenceRule } from '@domain/model';
import { testCtx } from '../../test/db';
import { ScheduleConflictDialog } from './ScheduleConflictDialog';

const weekly: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [6],
  start: d('2026-11-07'),
  end: { type: 'never' },
};
const daily: RecurrenceRule = {
  freq: 'daily',
  interval: 1,
  start: d('2026-12-03'),
  end: { type: 'never' },
};
const card = (id: string, title: string): Card => ({
  ...createCard(
    { categoryId: 'recurring', title, status: 'active', recurrence: weekly },
    testCtx(),
  ),
  id,
});
const CARDS = [card('a', 'Water plants'), card('b', 'Mow lawn'), card('c', 'Trash out')];

function setup(conflicts: Card[], total: number) {
  const onDone = vi.fn<(keep: ReadonlySet<string>) => void>();
  const onCancel = vi.fn();
  render(
    <ScheduleConflictDialog
      conflicts={conflicts}
      total={total}
      rule={daily}
      onDone={onDone}
      onCancel={onCancel}
    />,
  );
  const kept = () => [...(onDone.mock.calls[0]?.[0] ?? [])].sort();
  return { onDone, onCancel, kept };
}

describe('ScheduleConflictDialog (D-135)', () => {
  it('Replace all keeps nothing', async () => {
    const { onDone, kept } = setup(CARDS, 5);
    expect(
      screen.getByRole('dialog', { name: '3 of these 5 cards already have a schedule' }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Replace all/ }));
    expect(onDone).toHaveBeenCalledOnce();
    expect(kept()).toEqual([]);
  });

  it('Keep theirs keeps every card that has a schedule', async () => {
    const { kept } = setup(CARDS, 5);
    expect(screen.getByRole('button', { name: /Keep theirs/ })).toHaveTextContent(
      'Only the 2 cards without a schedule get the new one.',
    );
    await userEvent.click(screen.getByRole('button', { name: /Keep theirs/ }));
    expect(kept()).toEqual(['a', 'b', 'c']);
  });

  it('reads right for one card each way', () => {
    setup([card('a', 'Water plants')], 2);
    expect(
      screen.getByRole('dialog', { name: '1 of these 2 cards already has a schedule' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Keep theirs/ })).toHaveTextContent(
      'Only the 1 card without a schedule gets the new one.',
    );
  });

  it('"Do this for the rest" decides the remaining cards at once', async () => {
    const { onDone, kept } = setup(CARDS, 3);
    expect(
      screen.getByRole('dialog', { name: 'These 3 cards already have a schedule' }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Let me decide for each/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Replace' }));
    await userEvent.click(
      screen.getByRole('checkbox', { name: /Do this for the rest \(1 more card\)/ }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Keep' }));
    expect(onDone).toHaveBeenCalledOnce();
    expect(kept()).toEqual(['b', 'c']);
  });

  it('one card: no deciding card by card; Cancel and Escape cancel', async () => {
    const { onCancel } = setup([card('a', 'Water plants')], 1);
    expect(
      screen.getByRole('dialog', { name: 'This card already has a schedule' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Keep theirs/ })).toHaveTextContent(
      'They keep their own schedules.',
    );
    expect(screen.queryByRole('button', { name: /decide for each/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});
