import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { createZone, zoneTask, type Zone } from '@domain/model';
import { StoreProvider } from '@state/index';
import { carry } from '../../test/carry';
import { testStore } from '../../test/store';
import ZoneReviewPage from './ZoneReviewPage';

type Setup = Awaited<ReturnType<typeof testStore>>;

// The test store's today is Thursday, Dec 3, 2026; weeks start on Sunday.
async function open(withTasks = true) {
  const t: Setup = await testStore({ firstRunDone: true });
  const zone: Zone = createZone({ name: 'Kitchen', color: '#ffd6e0' }, t.ctx);
  const full: Zone = withTasks
    ? {
        ...zone,
        tasks: [
          zoneTask('Wipe counters', 'daily', t.ctx),
          zoneTask('Mop the floor', 'weekly', t.ctx),
          zoneTask('Sweep the porch', 'weekly', t.ctx),
          zoneTask('Clean the fridge', 'monthly', t.ctx),
        ],
      }
    : zone;
  await t.repos.zones.save(full);
  await t.store.getState().load();
  window.location.hash = `#/zone/${zone.id}/review`;
  render(
    <StoreProvider store={t.store}>
      <ZoneReviewPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { ...t, zoneId: zone.id };
}

const section = (name: string) => screen.getByRole('region', { name });
const cardIn = (region: HTMLElement, title: string) =>
  within(region).getByRole('button', { name: new RegExp(`^“${title}”`) });

afterEach(() => {
  window.location.hash = '';
});

describe('ZoneReviewPage (part 8.3, D-164)', () => {
  it('shows the new cards in sections by where they start, nothing saved yet', async () => {
    const { repos } = await open();
    expect(screen.getByRole('heading', { level: 1, name: 'New cards for Kitchen' })).toBeVisible();
    expect(screen.getByRole('link', { name: /Kitchen/ })).toBeVisible();
    const today = section('Today');
    expect(cardIn(today, 'Wipe counters')).toBeVisible();
    expect(within(today).getByText('Every day, starting today.')).toBeVisible();
    const week = section('This week');
    expect(within(week).getAllByRole('button', { name: /choose a folder/ })).toHaveLength(2);
    expect(within(week).getByText('Every Saturday, starting Sat, Dec 5.')).toBeVisible();
    const month = section('This month');
    expect(
      within(month).getByText('On the last day of each month, starting Thu, Dec 31.'),
    ).toBeVisible();
    // Sections alternate shades.
    expect(today).toHaveAttribute('data-shade', 'light');
    expect(week).toHaveAttribute('data-shade', 'dark');
    expect(month).toHaveAttribute('data-shade', 'light');
    expect(screen.getByRole('button', { name: 'File 4 cards' })).toBeEnabled();
    expect(await repos.cards.list()).toEqual([]);
  });

  it('switches a section to Tomorrow / Next week / Next month', async () => {
    await open();
    const week = section('This week');
    const later = within(week).getByRole('button', { name: 'Next week' });
    expect(later).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(later);
    const next = section('Next week');
    expect(within(next).getByRole('button', { name: 'Next week' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(next).getByText('Every Saturday, starting Sat, Dec 12.')).toBeVisible();
    await userEvent.click(within(section('Today')).getByRole('button', { name: 'Tomorrow' }));
    expect(within(section('Tomorrow')).getByText('Every day, starting Fri, Dec 4.')).toBeVisible();
  });

  it('a tapped card goes to the folder chosen, and can go back to its section', async () => {
    await open();
    await userEvent.click(cardIn(section('This week'), 'Mop the floor'));
    const menu = screen.getByRole('dialog', { name: 'Start “Mop the floor” in…' });
    expect(within(menu).queryByRole('button', { name: 'File in Archive' })).toBeNull();
    await userEvent.click(within(menu).getByRole('button', { name: 'File in Tuesday' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    const chosen = section('In folders you chose');
    expect(within(chosen).getByText('→ Tuesday')).toBeVisible();
    expect(
      within(section('This week')).getAllByRole('button', { name: /choose a folder/ }),
    ).toHaveLength(1);

    await userEvent.click(cardIn(chosen, 'Mop the floor'));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Back to This week' }),
    );
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'In folders you chose' })).toBeNull();
    });
    expect(
      within(section('This week')).getAllByRole('button', { name: /choose a folder/ }),
    ).toHaveLength(2);
  });

  it('a card dragged onto a folder goes there', async () => {
    await open();
    const { drop } = await carry(cardIn(section('This month'), 'Clean the fridge'), 'Next month');
    await drop();
    expect(within(section('In folders you chose')).getByText('→ Next month')).toBeVisible();
  });

  it('File makes the cards, back on the zone page with Undo', async () => {
    const { repos, zoneId } = await open();
    await userEvent.click(within(section('Today')).getByRole('button', { name: 'Tomorrow' }));
    await userEvent.click(cardIn(section('This week'), 'Mop the floor'));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'File in Tuesday' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'File 4 cards' }));
    await waitFor(() => {
      expect(window.location.hash).toBe(`#/zone/${zoneId}`);
    });
    const cards = await repos.cards.list();
    const byTitle = (title: string) => cards.find((c) => c.title === title);
    expect(cards).toHaveLength(4);
    expect(byTitle('Wipe counters')?.pauses).toEqual([{ from: '2026-12-03', until: '2026-12-04' }]);
    expect(byTitle('Mop the floor')).toMatchObject({ dueDate: '2026-12-08' });
    expect(byTitle('Sweep the porch')).toMatchObject({ dueDate: '2026-12-05' });
    expect(byTitle('Clean the fridge')).toMatchObject({ dueDate: '2026-12-31' });
    expect(cards.every((c) => c.zoneId === zoneId && c.color === '#ffd6e0')).toBe(true);

    const toast = await screen.findByRole('status');
    expect(toast).toHaveTextContent('Filed 4 cards for “Kitchen”');
    await userEvent.click(within(toast).getByRole('button', { name: 'Undo' }));
    await waitFor(async () => {
      expect(await repos.cards.list()).toEqual([]);
    });
  });

  it('says so when every task has a card', async () => {
    await open(false);
    expect(screen.getByText('Every task in “Kitchen” has a card already.')).toBeVisible();
    expect(screen.queryByRole('button', { name: /^File/ })).toBeNull();
  });
});
