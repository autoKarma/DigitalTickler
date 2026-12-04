import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  createCard,
  createCompletion,
  localDate as d,
  type Card,
  type CardInput,
  type CompletionOutcome,
  type Settings,
} from '@domain/model';
import TodayPage from '@features/today/TodayPage';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import { CardMetricsStrip } from './CardMetricsStrip';
import { periodLabel } from './periodLabel';

// The test store's clock is Thursday, Dec 3 2026, at noon.
let n = 0;
function rec(cardId: string, date: string, outcome: CompletionOutcome) {
  n += 1;
  return {
    ...createCompletion({ cardId, date: d(date), outcome }, testCtx()),
    id: `r${String(n)}`,
  };
}

async function setup(
  input: Partial<CardInput> & Partial<Pick<Card, 'metricsResetOn'>>,
  records: ReturnType<typeof rec>[] = [],
  settings: Partial<Settings> = {},
) {
  const { store, repos } = await testStore({ firstRunDone: true, ...settings });
  const card: Card = {
    ...createCard(
      {
        categoryId: 'daily',
        title: 'Water plants',
        status: 'active',
        filedOn: d('2026-11-28'),
        ...input,
      },
      testCtx(),
    ),
    ...(input.metricsResetOn !== undefined ? { metricsResetOn: input.metricsResetOn } : {}),
    id: 'c0',
  };
  await repos.cards.save(card);
  await repos.completions.saveMany(records);
  await store.getState().load();
  return { store, repos, card };
}

const squares = (strip: HTMLElement) =>
  [...strip.querySelectorAll('[data-state]')].map((el) => el.getAttribute('data-state'));

describe('CardMetricsStrip (WL 7.5)', () => {
  it("shows a daily card's month from its records", async () => {
    const { store, card } = await setup({}, [
      rec('c0', '2026-11-30', 'completed'),
      rec('c0', '2026-12-01', 'completed'),
      rec('c0', '2026-12-02', 'skipped'),
    ]);
    render(
      <StoreProvider store={store}>
        <CardMetricsStrip card={card} />
      </StoreProvider>,
    );
    const strip = await screen.findByRole('img', { name: '1 done, 1 skipped, this month' });
    // November's records aren't in December's counts.
    expect(squares(strip)).toEqual(['completed', 'skipped', 'today']);
    expect(within(strip).getByText('1/2')).toBeInTheDocument();
  });

  it("uses the card's own colors over the global ones", async () => {
    const { store, card } = await setup(
      { metrics: { completeColor: '#112233' } },
      [rec('c0', '2026-12-01', 'completed')],
      {
        metrics: {
          enabled: true,
          resetInterval: 'auto',
          completeColor: '#aa0000',
          skipColor: '#bbbbbb',
          display: 'ratio',
        },
      },
    );
    render(
      <StoreProvider store={store}>
        <CardMetricsStrip card={card} />
      </StoreProvider>,
    );
    const strip = await screen.findByRole('img');
    expect(strip.style.getPropertyValue('--strip-complete')).toBe('#112233');
    expect(strip.style.getPropertyValue('--strip-skip')).toBe('#bbbbbb');
  });

  it('shows a percentage when Settings asks, unless the card says ratio (part 4.3)', async () => {
    const records = [rec('c0', '2026-12-01', 'completed'), rec('c0', '2026-12-02', 'skipped')];
    const percent = {
      metrics: {
        enabled: true,
        resetInterval: 'auto' as const,
        completeColor: null,
        skipColor: null,
        display: 'percent' as const,
      },
    };
    const { store, card } = await setup({}, records, percent);
    const ratio: Card = { ...card, id: 'c1', metrics: { display: 'ratio' } };
    await store.getState().loadMetrics([card.id]);
    render(
      <StoreProvider store={store}>
        <CardMetricsStrip card={card} />
      </StoreProvider>,
    );
    expect(await screen.findByText('50%')).toBeInTheDocument();
    // The same records under a card that overrides the display.
    store.setState({
      metricsRecords: {
        ...store.getState().metricsRecords,
        c1: { from: null, records: records.map((r) => ({ ...r, cardId: 'c1' })) },
      },
    });
    render(
      <StoreProvider store={store}>
        <CardMetricsStrip card={ratio} />
      </StoreProvider>,
    );
    expect(await screen.findByText('1/2')).toBeInTheDocument();
  });

  it('shows nothing for an idea, or with metrics turned off', async () => {
    const { store, card } = await setup({ categoryId: 'idea', filedOn: null });
    const off: Card = { ...card, categoryId: 'daily', metrics: { enabled: false } };
    const { container } = render(
      <StoreProvider store={store}>
        <CardMetricsStrip card={card} />
        <CardMetricsStrip card={off} />
      </StoreProvider>,
    );
    await Promise.resolve();
    expect(container).toBeEmptyDOMElement();
    expect(store.getState().metricsRecords).toEqual({});
  });
});

describe('the strip on the Today table', () => {
  it("shows a recurring card's occurrences, and records the answer when it is marked", async () => {
    const { store } = await setup(
      {
        categoryId: 'recurring',
        filedOn: d('2026-11-01'),
        dueDate: d('2026-12-03'),
        recurrence: {
          freq: 'weekly',
          interval: 1,
          byWeekday: [2, 4],
          start: d('2026-11-01'),
          end: { type: 'never' },
        },
      },
      [rec('c0', '2026-12-01', 'completed')],
    );
    render(
      <StoreProvider store={store}>
        <TodayPage />
      </StoreProvider>,
    );
    const strip = await screen.findByRole('img', { name: '1 done, 0 skipped, this month' });
    expect(squares(strip)).toEqual(['completed', 'today']);
    await userEvent.click(screen.getByRole('button', { name: 'Done: Water plants' }));
    await waitFor(() => {
      expect(store.getState().metricsRecords.c0?.records).toHaveLength(2);
    });
  });

  it('shows the skips of a one-time card once it has been skipped', async () => {
    const { store } = await setup(
      { categoryId: 'oneTime', filedOn: null, dueDate: d('2026-12-03') },
      [rec('c0', '2026-11-20', 'skipped'), rec('c0', '2026-11-27', 'skipped')],
    );
    render(
      <StoreProvider store={store}>
        <TodayPage />
      </StoreProvider>,
    );
    expect(await screen.findByRole('img', { name: 'Skipped 2 times' })).toBeInTheDocument();
  });
});

describe('periodLabel', () => {
  it('names the period the numbers cover', () => {
    expect(periodLabel({ interval: 'month', start: d('2026-12-01'), end: d('2026-12-31') })).toBe(
      'this month',
    );
    expect(periodLabel({ interval: 'year', start: d('2026-01-01'), end: d('2026-12-31') })).toBe(
      'this year',
    );
    expect(periodLabel({ interval: 'manual', start: null, end: null })).toBe('so far');
    expect(
      periodLabel({ interval: 'month', start: d('2026-12-02'), end: d('2026-12-31') }),
    ).toMatch(/^since .*Dec.* 2/);
  });
});
