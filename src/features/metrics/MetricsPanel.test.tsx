import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import {
  createCard,
  createCompletion,
  localDate as d,
  type Card,
  type CompletionOutcome,
  type Settings,
} from '@domain/model';
import EditCardPage from '@features/cardEditor/EditCardPage';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';

// The test store's clock is Thursday, Dec 3 2026, at noon.
afterEach(() => {
  window.location.hash = '';
});

let n = 0;
function rec(date: string, outcome: CompletionOutcome) {
  n += 1;
  return {
    ...createCompletion({ cardId: 'c0', date: d(date), outcome }, testCtx()),
    id: `r${String(n)}`,
  };
}

/** A daily card filed on Nov 28: done twice, skipped once this month. */
async function setup(card: Partial<Card> = {}, settings: Partial<Settings> = {}) {
  const { store, repos } = await testStore({ firstRunDone: true, ...settings });
  const saved: Card = {
    ...createCard(
      { categoryId: 'daily', title: 'Water plants', status: 'active', filedOn: d('2026-11-28') },
      testCtx(),
    ),
    id: 'c0',
    ...card,
  };
  await repos.cards.save(saved);
  await repos.completions.saveMany([
    rec('2026-12-01', 'completed'),
    rec('2026-12-02', 'skipped'),
    rec('2026-12-03', 'completed'),
  ]);
  await store.getState().load();
  window.location.hash = `#/card/${saved.id}`;
  render(
    <StoreProvider store={store}>
      <EditCardPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos, card: saved };
}

const stripButton = () => screen.findByRole('button', { name: /^Metrics settings/ });
const panel = () => screen.getByRole('region', { name: 'Metrics for this card' });

async function openPanel() {
  const button = await stripButton();
  await userEvent.click(button);
  return panel();
}

const save = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await screen.findByText(/^Saved/);
};

describe('A card’s metrics settings (D-096)', () => {
  it('opens and closes from the strip in the editor', async () => {
    await setup();
    const button = await stripButton();
    expect(await within(button).findByText('2/3')).toBeInTheDocument();
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(button).toHaveAttribute('aria-controls', panel().id);
    await userEvent.click(button);
    expect(screen.queryByRole('region', { name: 'Metrics for this card' })).not.toBeInTheDocument();
  });

  it('follows the global settings until the card has its own', async () => {
    await setup(
      {},
      {
        metrics: {
          enabled: true,
          resetInterval: 'year',
          completeColor: null,
          skipColor: null,
          display: 'ratio',
        },
      },
    );
    const region = await openPanel();
    expect(within(region).getByRole('combobox', { name: 'Show metrics' })).toHaveDisplayValue(
      'As in Settings: shown',
    );
    expect(
      within(region).getByRole('combobox', { name: 'Start counting again' }),
    ).toHaveDisplayValue('As in Settings: Every year');
    expect(
      within(region).getByRole('combobox', { name: 'Show the numbers as' }),
    ).toHaveDisplayValue('As in Settings: Ratio (12/15)');
    const done = within(region).getByRole('group', { name: 'Done squares' });
    expect(within(done).getByRole('radio', { name: 'As in Settings' })).toBeChecked();
  });

  it('previews a percentage at once and keeps it only on Save', async () => {
    const { repos, card } = await setup();
    const region = await openPanel();
    await userEvent.selectOptions(
      within(region).getByRole('combobox', { name: 'Show the numbers as' }),
      'Percentage (80%)',
    );
    const button = await stripButton();
    expect(within(button).getByText('67%')).toBeInTheDocument();
    expect((await repos.cards.get(card.id))?.metrics).toBeNull();
    await save();
    expect((await repos.cards.get(card.id))?.metrics).toEqual({ display: 'percent' });
  });

  it('goes back to the global setting with "As in Settings"', async () => {
    const { repos, card } = await setup({ metrics: { display: 'percent', enabled: true } });
    const region = await openPanel();
    await userEvent.selectOptions(
      within(region).getByRole('combobox', { name: 'Show the numbers as' }),
      'As in Settings: Ratio (12/15)',
    );
    await userEvent.selectOptions(
      within(region).getByRole('combobox', { name: 'Show metrics' }),
      'As in Settings: shown',
    );
    await save();
    expect((await repos.cards.get(card.id))?.metrics).toBeNull();
  });

  it('hides the metrics on this card, leaving a way back in the editor', async () => {
    const { repos, card } = await setup();
    const region = await openPanel();
    await userEvent.selectOptions(
      within(region).getByRole('combobox', { name: 'Show metrics' }),
      'Hidden',
    );
    const button = await stripButton();
    expect(within(button).getByText('Metrics off')).toBeInTheDocument();
    expect(within(region).queryByRole('combobox', { name: 'Start counting again' })).toBeNull();
    expect(within(region).queryByRole('button', { name: 'Reset now' })).toBeNull();
    await save();
    expect((await repos.cards.get(card.id))?.metrics).toEqual({ enabled: false });
  });

  it('shows the metrics on this card when they are off in Settings', async () => {
    await setup(
      { metrics: { enabled: true } },
      {
        metrics: {
          enabled: false,
          resetInterval: 'auto',
          completeColor: null,
          skipColor: null,
          display: 'ratio',
        },
      },
    );
    const button = await stripButton();
    expect(await within(button).findByText('2/3')).toBeInTheDocument();
    const region = await openPanel();
    expect(within(region).getByRole('combobox', { name: 'Show metrics' })).toHaveDisplayValue(
      'Shown',
    );
    expect(
      within(region).getByRole('option', { name: 'As in Settings: hidden' }),
    ).toBeInTheDocument();
  });

  it('sets the reset interval for this card', async () => {
    const { repos, card } = await setup();
    const region = await openPanel();
    await userEvent.selectOptions(
      within(region).getByRole('combobox', { name: 'Start counting again' }),
      'Only when I reset',
    );
    await save();
    expect((await repos.cards.get(card.id))?.metrics).toEqual({ resetInterval: 'manual' });
  });

  it('picks colors: a preset, the default shade, a custom one, or as in Settings', async () => {
    const { repos, card } = await setup();
    const region = await openPanel();
    const done = within(region).getByRole('group', { name: 'Done squares' });
    const skipped = within(region).getByRole('group', { name: 'Skipped squares' });
    await userEvent.click(within(done).getByRole('radio', { name: 'Sage' }));
    const strip = within(await stripButton()).getByRole('img');
    expect(strip.style.getPropertyValue('--strip-complete')).toBe('#9cc49a');
    fireEvent.change(within(skipped).getByLabelText('Custom color'), {
      target: { value: '#445566' },
    });
    expect(strip.style.getPropertyValue('--strip-skip')).toBe('#445566');
    await save();
    expect((await repos.cards.get(card.id))?.metrics).toEqual({
      completeColor: '#9cc49a',
      skipColor: '#445566',
    });
  });

  it('keeps the default shade on this card even when Settings has a color', async () => {
    const { repos, card } = await setup(
      {},
      {
        metrics: {
          enabled: true,
          resetInterval: 'auto',
          completeColor: '#9cc49a',
          skipColor: null,
          display: 'ratio',
        },
      },
    );
    const region = await openPanel();
    const done = within(region).getByRole('group', { name: 'Done squares' });
    await userEvent.click(within(done).getByRole('radio', { name: 'Default' }));
    expect(
      within(await stripButton())
        .getByRole('img')
        .style.getPropertyValue('--strip-complete'),
    ).toBe('');
    await save();
    expect((await repos.cards.get(card.id))?.metrics).toEqual({ completeColor: null });
  });

  it('resets the counts with Save, and can undo the reset before that', async () => {
    const { repos, card } = await setup();
    const region = await openPanel();
    expect(within(region).getByText('Start the counts again from today.')).toBeInTheDocument();
    await userEvent.click(within(region).getByRole('button', { name: 'Reset now' }));
    // From today: only today's completion counts.
    expect(within(await stripButton()).getByText('1/1')).toBeInTheDocument();
    expect(
      within(region).getByText('The counts start again from today when you save.'),
    ).toBeInTheDocument();
    await userEvent.click(within(region).getByRole('button', { name: 'Undo reset' }));
    expect(within(await stripButton()).getByText('2/3')).toBeInTheDocument();
    await userEvent.click(within(region).getByRole('button', { name: 'Reset now' }));
    await save();
    expect((await repos.cards.get(card.id))?.metricsResetOn).toBe('2026-12-03');
  });

  it('says when the card was last reset, and offers no second reset the same day', async () => {
    await setup({ metricsResetOn: d('2026-12-03') });
    const region = await openPanel();
    expect(within(region).getByRole('button', { name: 'Reset now' })).toBeDisabled();
    expect(within(region).getByText('Reset today.')).toBeInTheDocument();
  });

  it('names the day of an earlier reset', async () => {
    await setup({ metricsResetOn: d('2026-12-02') });
    const region = await openPanel();
    expect(within(region).getByText(/^Last reset Wed, Dec 2/)).toBeInTheDocument();
  });

  it('offers only show/hide and reset on a one-time card, which says when never skipped', async () => {
    await setup({ categoryId: 'oneTime', filedOn: null, tabId: 'nextWeek' });
    const button = await stripButton();
    await waitFor(() => {
      expect(within(button).getByText(/Skipped 1×/)).toBeInTheDocument();
    });
    const region = await openPanel();
    expect(within(region).getByRole('combobox', { name: 'Show metrics' })).toBeInTheDocument();
    expect(within(region).getByRole('button', { name: 'Reset now' })).toBeInTheDocument();
    expect(within(region).queryByRole('combobox', { name: 'Start counting again' })).toBeNull();
    expect(within(region).queryByRole('group', { name: 'Done squares' })).toBeNull();
    await userEvent.click(within(region).getByRole('button', { name: 'Reset now' }));
    expect(within(button).getByText('Never skipped')).toBeInTheDocument();
  });

  it('has no metrics button on an idea card', async () => {
    await setup({ categoryId: 'idea', filedOn: null, tabId: 'someday' });
    expect(screen.getByRole('textbox', { name: 'Title' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Metrics settings/ })).toBeNull();
  });
});
