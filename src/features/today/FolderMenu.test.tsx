import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { menuTabs, subtaskMenuTabs } from '@domain/advance';
import { createCard, defaultSettings, localDate as d, type CardKind } from '@domain/model';
import { testCtx } from '../../test/db';
import { FolderMenu } from './FolderMenu';

const today = d('2026-12-03');
const settings = defaultSettings();

function renderMenu(kind: CardKind, mode: 'drag' | 'tap' = 'tap', pastDay?: string) {
  const onFile = vi.fn();
  const onClose = vi.fn();
  const card = createCard({ categoryId: kind, title: 'Call mom', status: 'active' }, testCtx());
  render(
    <FolderMenu
      card={card}
      kind={kind}
      tabs={menuTabs(kind, today, settings)}
      mode={mode}
      today={today}
      onFile={onFile}
      onClose={onClose}
      pastDay={pastDay}
    />,
  );
  return { onFile, onClose, dialog: screen.getByRole('dialog') };
}

describe('FolderMenu (D-083)', () => {
  it('names what a drop does for each type', () => {
    renderMenu('daily', 'drag');
    expect(screen.getByRole('heading', { name: 'Skip “Call mom” for today' })).toBeVisible();
    expect(screen.getByText('Drop it on any folder. It’s back tomorrow.')).toBeVisible();
  });

  it('in catch-up, names the past day a daily card is skipped on (D-087)', () => {
    renderMenu('daily', 'drag', 'Fri, Dec 4');
    expect(screen.getByRole('heading', { name: 'Skip “Call mom” on Fri, Dec 4' })).toBeVisible();
    expect(screen.getByText('Drop it on any folder. It carries on as usual.')).toBeVisible();
  });

  it('moves ideas and projects rather than skipping them', () => {
    renderMenu('project', 'drag');
    expect(screen.getByRole('heading', { name: 'Move “Call mom” to…' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'File in Someday' })).toBeVisible();
  });

  it.each(['idea', 'project'] as const)(
    'pins Someday below the list for %s cards, in view without scrolling (D-115)',
    async (kind) => {
      const { onFile, dialog } = renderMenu(kind);
      const [list] = within(dialog).getAllByRole('group');
      const pinned = within(dialog).getByRole('button', { name: 'File in Someday' });
      if (!list) throw new Error('no folder list');
      expect(list).not.toContainElement(pinned);
      // Below the list, above Pick a date….
      const date = within(dialog).getByRole('button', { name: 'Pick a date…' });
      expect(list.compareDocumentPosition(pinned)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(pinned.compareDocumentPosition(date)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      await userEvent.click(pinned);
      expect(onFile).toHaveBeenCalledWith({ tabId: 'someday' });
    },
  );

  it('keeps Someday in the list for other cards', () => {
    const { dialog } = renderMenu('oneTime');
    const groups = within(dialog).getAllByRole('group');
    expect(groups).toHaveLength(1);
    const [list] = groups;
    if (!list) throw new Error('no folder list');
    expect(within(list).getByRole('button', { name: 'File in Someday' })).toBeVisible();
  });

  it('while dragging, shows only the folders', () => {
    renderMenu('oneTime', 'drag');
    expect(screen.getByText('Drop it on a folder.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Pick a date…' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Keep it for today' })).not.toBeInTheDocument();
  });

  it('files in a tapped folder', async () => {
    const { onFile, dialog } = renderMenu('oneTime');
    await userEvent.click(within(dialog).getByRole('button', { name: 'File in Saturday' }));
    expect(onFile).toHaveBeenCalledWith({ tabId: 'sat' });
  });

  it('files on a picked date, but not on today', async () => {
    const { onFile, dialog } = renderMenu('oneTime');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Pick a date…' }));
    const date = within(dialog).getByLabelText('Date');
    const file = within(dialog).getByRole('button', { name: 'File' });
    await userEvent.type(date, '2026-12-03');
    expect(file).toBeDisabled();
    await userEvent.clear(date);
    await userEvent.type(date, '2026-12-24');
    await userEvent.click(file);
    expect(onFile).toHaveBeenCalledWith({ date: '2026-12-24' });
  });

  it('closes with Keep it for today or Escape', async () => {
    const { onClose } = renderMenu('oneTime');
    await userEvent.click(screen.getByRole('button', { name: 'Keep it for today' }));
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('FolderMenu scheduling a subtask (6.3a, D-121)', () => {
  function renderSchedule(scheduled: boolean) {
    const onFile = vi.fn();
    const onClose = vi.fn();
    const onBack = vi.fn();
    const card = createCard(
      { categoryId: 'oneTime', title: 'Kitchen remodel: Call plumber', status: 'active' },
      testCtx(),
    );
    render(
      <FolderMenu
        card={card}
        kind="oneTime"
        tabs={subtaskMenuTabs(today, settings)}
        mode="tap"
        today={today}
        onFile={onFile}
        onClose={onClose}
        schedule={{ name: 'Call plumber', scheduled, onBack }}
      />,
    );
    return { onFile, onClose, onBack };
  }

  it('names the subtask, and Cancel closes it', async () => {
    const { onClose } = renderSchedule(false);
    expect(screen.getByRole('heading', { name: 'Schedule “Call plumber”' })).toBeVisible();
    expect(screen.getByText('Tap a folder.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Back to the project' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('can pick today’s date', async () => {
    const { onFile } = renderSchedule(false);
    await userEvent.click(screen.getByRole('button', { name: 'Pick a date…' }));
    const field = screen.getByLabelText('Date');
    expect(field).toHaveAttribute('min', today);
    await userEvent.type(field, today);
    await userEvent.click(screen.getByRole('button', { name: 'File' }));
    expect(onFile).toHaveBeenCalledWith({ date: today });
  });

  it('offers Back to the project once the subtask is scheduled', async () => {
    const { onBack } = renderSchedule(true);
    await userEvent.click(screen.getByRole('button', { name: 'Back to the project' }));
    expect(onBack).toHaveBeenCalled();
  });
});
