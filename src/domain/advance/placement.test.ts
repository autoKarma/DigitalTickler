import { describe, expect, it } from 'vitest';
import { tabLayout } from '../tabs/engine';
import { advanceBucket, placeCard } from './placement';
import { active, d, MONTHS_ON, SETTINGS } from './testkit';

describe('placeCard', () => {
  const today = d('2026-12-02'); // Wednesday
  const layout = tabLayout(today, SETTINGS);

  it('puts daily cards on today', () => {
    expect(placeCard(active({ categoryId: 'daily' }), 'daily', today, layout)).toBe('wed');
  });

  it('places dated cards by date, and overdue ones on today', () => {
    expect(
      placeCard(
        active({ categoryId: 'oneTime', dueDate: d('2026-12-04') }),
        'oneTime',
        today,
        layout,
      ),
    ).toBe('fri');
    expect(
      placeCard(
        active({ categoryId: 'oneTime', dueDate: d('2026-12-20') }),
        'oneTime',
        today,
        layout,
      ),
    ).toBe('thisMonth');
    expect(
      placeCard(
        active({ categoryId: 'oneTime', dueDate: d('2026-11-01') }),
        'oneTime',
        today,
        layout,
      ),
    ).toBe('wed');
    expect(
      placeCard(
        active({ categoryId: 'recurring', dueDate: d('2026-12-09') }),
        'recurring',
        today,
        layout,
      ),
    ).toBe('nextWeek');
  });

  it('keeps undated cards in the tab they were filed in', () => {
    expect(
      placeCard(active({ categoryId: 'oneTime', tabId: 'nextWeek' }), 'oneTime', today, layout),
    ).toBe('nextWeek');
    expect(placeCard(active({ categoryId: 'idea', tabId: 'someday' }), 'idea', today, layout)).toBe(
      'someday',
    );
  });

  it('shows a card filed behind a month tab behind its season while month tabs are off (D-145)', () => {
    const place = (tabId: 'mar' | 'jul' | 'oct' | 'jan' | 'dec') =>
      placeCard(active({ categoryId: 'oneTime', tabId }), 'oneTime', today, layout);
    expect(place('mar')).toBe('spring');
    expect(place('jul')).toBe('summer');
    expect(place('oct')).toBe('fall');
    expect(place('jan')).toBe('winter');
    expect(place('dec')).toBe('winter');
  });

  it('puts the card back behind its month tab when month tabs are on again (D-145)', () => {
    const monthsOn = tabLayout(today, MONTHS_ON);
    const card = active({ categoryId: 'oneTime', tabId: 'mar' });
    expect(placeCard(card, 'oneTime', today, monthsOn)).toBe('mar');
  });

  it('maps a paused daily card behind a hidden month tab to its season too (D-145)', () => {
    const card = active({
      categoryId: 'daily',
      tabId: 'jul',
      pauses: [{ from: today, until: null }],
    });
    expect(placeCard(card, 'daily', today, layout)).toBe('summer');
  });

  it('keeps a skipped one-time card waiting for a reschedule on today (D-061)', () => {
    const card = active({ categoryId: 'oneTime', tabId: 'nextWeek', needsReschedule: true });
    expect(placeCard(card, 'oneTime', today, layout)).toBe('wed');
  });

  it('archived cards are in the archive; drafts, done and unfiled cards are not in the box', () => {
    expect(
      placeCard(active({ categoryId: 'project', status: 'archived' }), 'project', today, layout),
    ).toBe('archive');
    expect(
      placeCard(active({ categoryId: 'oneTime', status: 'draft' }), 'oneTime', today, layout),
    ).toBeNull();
    expect(
      placeCard(active({ categoryId: 'oneTime', status: 'done' }), 'oneTime', today, layout),
    ).toBeNull();
    expect(placeCard(active({ categoryId: 'idea' }), 'idea', today, layout)).toBeNull();
  });
});

describe('advanceBucket in Classic (D-172)', () => {
  const feb = active({ categoryId: 'oneTime', tabId: 'feb', filedOn: d('2026-12-02') });

  it('leaves a month-tab card behind its tab until the month starts', () => {
    expect(advanceBucket(feb, d('2027-01-31'), 'classic')).toBe(feb);
  });

  it('brings it to today when the month starts, still behind its tab', () => {
    expect(advanceBucket(feb, d('2027-02-01'), 'classic')).toEqual({
      ...feb,
      needsReschedule: true,
    });
    expect(advanceBucket(feb, d('2027-03-15'), 'classic')).toMatchObject({
      needsReschedule: true,
    });
  });

  it('leaves a card already waiting as it is', () => {
    const waiting = { ...feb, needsReschedule: true };
    expect(advanceBucket(waiting, d('2027-02-02'), 'classic')).toBe(waiting);
  });

  it("treats this month's own tab as next year's month", () => {
    const dec = active({ categoryId: 'oneTime', tabId: 'dec', filedOn: d('2026-12-02') });
    expect(advanceBucket(dec, d('2027-11-30'), 'classic')).toBe(dec);
    expect(advanceBucket(dec, d('2027-12-01'), 'classic')).toMatchObject({
      needsReschedule: true,
    });
  });

  it('never moves Someday, Archive, dated or inactive cards', () => {
    for (const tabId of ['someday', 'archive']) {
      const card = active({ categoryId: 'oneTime', tabId, filedOn: d('2026-01-01') });
      expect(advanceBucket(card, d('2027-06-01'), 'classic')).toBe(card);
    }
    const dated = active({
      categoryId: 'oneTime',
      dueDate: d('2027-02-03'),
      filedOn: d('2026-12-02'),
    });
    expect(advanceBucket(dated, d('2027-02-04'), 'classic')).toBe(dated);
  });

  it('a waiting card is on today’s tab', () => {
    const layout = tabLayout(d('2027-02-01'), { ...SETTINGS, mode: 'classic' });
    const waiting = advanceBucket(feb, d('2027-02-01'), 'classic');
    expect(placeCard(waiting, 'oneTime', d('2027-02-01'), layout)).toBe('d1');
    expect(
      placeCard(
        feb,
        'oneTime',
        d('2027-01-20'),
        tabLayout(d('2027-01-20'), { ...SETTINGS, mode: 'classic' }),
      ),
    ).toBe('feb');
  });
});

describe('advanceBucket (D-062)', () => {
  const nextMonth = active({ categoryId: 'oneTime', tabId: 'nextMonth', filedOn: d('2026-12-02') });

  it('moves a Next month card to This month when that month starts', () => {
    expect(advanceBucket(nextMonth, d('2026-12-31'))).toBe(nextMonth);
    expect(advanceBucket(nextMonth, d('2027-01-01'))).toMatchObject({
      tabId: 'thisMonth',
      filedOn: '2027-01-01',
    });
  });

  it('after a long absence a Next month card is simply This month', () => {
    expect(advanceBucket(nextMonth, d('2027-04-10'))).toMatchObject({ tabId: 'thisMonth' });
  });

  it('moves a month-tab card to Next month a month ahead, then to This month', () => {
    const feb = active({ categoryId: 'oneTime', tabId: 'feb', filedOn: d('2026-12-02') });
    expect(advanceBucket(feb, d('2026-12-31'))).toBe(feb);
    const moved = advanceBucket(feb, d('2027-01-01'));
    expect(moved).toMatchObject({ tabId: 'nextMonth', filedOn: '2027-01-01' });
    expect(advanceBucket(moved, d('2027-02-01'))).toMatchObject({ tabId: 'thisMonth' });
    expect(advanceBucket(feb, d('2027-02-10'))).toMatchObject({ tabId: 'thisMonth' });
  });

  it("treats this month's own tab as next year's month", () => {
    const dec = active({ categoryId: 'oneTime', tabId: 'dec', filedOn: d('2026-12-02') });
    expect(advanceBucket(dec, d('2027-10-31'))).toBe(dec);
    expect(advanceBucket(dec, d('2027-11-01'))).toMatchObject({ tabId: 'nextMonth' });
  });

  it('crosses the year end', () => {
    const jan = active({ categoryId: 'oneTime', tabId: 'jan', filedOn: d('2026-10-15') });
    expect(advanceBucket(jan, d('2026-12-01'))).toMatchObject({ tabId: 'nextMonth' });
  });

  it('never moves other tabs, dated cards, cards with no filing day or inactive cards', () => {
    for (const tabId of ['nextWeek', 'thisMonth', 'spring', 'someday', 'archive']) {
      const card = active({ categoryId: 'oneTime', tabId, filedOn: d('2026-01-01') });
      expect(advanceBucket(card, d('2027-06-01'))).toBe(card);
    }
    const dated = active({
      categoryId: 'oneTime',
      tabId: 'nextMonth',
      dueDate: d('2027-01-10'),
      filedOn: d('2026-12-02'),
    });
    expect(advanceBucket(dated, d('2027-02-01'))).toBe(dated);
    const unknown = active({ categoryId: 'oneTime', tabId: 'nextMonth' });
    expect(advanceBucket(unknown, d('2027-02-01'))).toBe(unknown);
    const done = { ...nextMonth, status: 'done' as const };
    expect(advanceBucket(done, d('2027-02-01'))).toBe(done);
  });
});
