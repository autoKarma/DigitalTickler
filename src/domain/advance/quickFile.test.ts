import { describe, expect, it } from 'vitest';
import { fileNewCardIn } from './fileNew';
import { quickFileChips } from './quickFile';
import { active, CLASSIC, d, MONTHS_ON, SETTINGS, testCtx } from './testkit';

const ids = (today: string, settings = SETTINGS) =>
  quickFileChips(d(today), settings).map((chip) => `${chip.label}: ${chip.tabId}`);

describe('quickFileChips (D-103)', () => {
  it('offers Today, Tomorrow, Next week and Next month, in that order', () => {
    // Thursday, Dec 3 2026.
    expect(ids('2026-12-03')).toEqual([
      'Today: thu',
      'Tomorrow: fri',
      'Next week: nextWeek',
      'Next month: nextMonth',
    ]);
  });

  it('follows the day tabs through the whole week, whatever day the week starts on', () => {
    const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    for (const weekStartsOn of [0, 1, 6] as const) {
      for (let i = 0; i < 7; i++) {
        // Sunday, Dec 6 2026, onwards.
        const today = `2026-12-${String(6 + i).padStart(2, '0')}`;
        const chips = quickFileChips(d(today), { ...SETTINGS, weekStartsOn });
        expect(chips.map((c) => c.tabId).slice(0, 2)).toEqual([days[i], days[(i + 1) % 7]]);
      }
    }
  });

  it('crosses a month and a year end', () => {
    expect(ids('2026-12-31')).toEqual([
      'Today: thu',
      'Tomorrow: fri',
      'Next week: nextWeek',
      'Next month: nextMonth',
    ]);
    expect(ids('2027-02-28', MONTHS_ON)).toEqual([
      'Today: sun',
      'Tomorrow: mon',
      'Next week: nextWeek',
      'Next month: nextMonth',
    ]);
  });

  it('in Classic, Next week is the day a week out and Next month its month tab (D-172)', () => {
    expect(ids('2026-12-03', CLASSIC)).toEqual([
      'Today: d3',
      'Tomorrow: d4',
      'Next week: d10',
      'Next month: jan',
    ]);
    expect(ids('2027-01-31', CLASSIC)).toEqual([
      'Today: d31',
      'Tomorrow: d1',
      'Next week: d7',
      'Next month: feb',
    ]);
  });

  it('in Classic, Next week files a week from today', () => {
    const today = d('2026-12-28');
    const nextWeek = quickFileChips(today, CLASSIC)[2];
    const draft = { ...active({ categoryId: 'oneTime' }), status: 'draft' as const };
    const result = fileNewCardIn(
      draft,
      'oneTime',
      nextWeek?.tabId ?? '',
      today,
      CLASSIC,
      testCtx(),
    );
    expect(result.ok && result.card.dueDate).toBe('2027-01-04');
  });

  it('files where the tab says: dated for the days, undated for next week and next month', () => {
    const ctx = testCtx('2026-12-03T12:00:00Z');
    const today = d('2026-12-03');
    const [todayChip, tomorrow, nextWeek, nextMonth] = quickFileChips(today, SETTINGS);
    const file = (tabId: string | undefined) => {
      const draft = { ...active({ categoryId: 'oneTime' }), status: 'draft' as const };
      const result = fileNewCardIn(draft, 'oneTime', tabId ?? '', today, SETTINGS, ctx);
      if (!result.ok) throw new Error('not filed');
      return { dueDate: result.card.dueDate, tabId: result.card.tabId };
    };
    expect(file(todayChip?.tabId)).toEqual({ dueDate: '2026-12-03', tabId: null });
    expect(file(tomorrow?.tabId)).toEqual({ dueDate: '2026-12-04', tabId: null });
    expect(file(nextWeek?.tabId)).toEqual({ dueDate: null, tabId: 'nextWeek' });
    expect(file(nextMonth?.tabId)).toEqual({ dueDate: null, tabId: 'nextMonth' });
  });
});
