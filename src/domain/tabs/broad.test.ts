import { describe, expect, it } from 'vitest';
import { localDate } from '../model/localDate';
import { isFrequencyTab } from './broad';
import { tabForDate, tabLayout, tabsForMode, type TabSettings } from './engine';

const d = localDate;
const BROAD: TabSettings = { mode: 'broad', weekStartsOn: 0, showMonthTabs: true };

describe('Daily / Weekly / Monthly tabs (WL 4.3, D-173)', () => {
  it('lists Daily, Weekly, Monthly, Someday and Archive front to back', () => {
    expect(tabsForMode(BROAD).map((t) => [t.id, t.label, t.colorId, t.order])).toEqual([
      ['daily', 'Daily', 'daily', 0],
      ['weekly', 'Weekly', 'weekly', 1],
      ['monthly', 'Monthly', 'monthly', 2],
      ['someday', 'Someday', 'future', 3],
      ['archive', 'Archive', 'archive', 4],
    ]);
  });

  it('ignores the week start and the month tab setting', () => {
    expect(tabsForMode({ ...BROAD, weekStartsOn: 1, showMonthTabs: false })).toEqual(
      tabsForMode(BROAD),
    );
  });

  it('hands out copies, so a caller cannot change the layout', () => {
    const [first] = tabsForMode(BROAD);
    if (first) first.label = 'Changed';
    expect(tabsForMode(BROAD)[0]?.label).toBe('Daily');
  });

  it('knows its frequency tabs', () => {
    expect(isFrequencyTab('weekly')).toBe(true);
    expect(isFrequencyTab('monthly')).toBe(true);
    for (const id of ['daily', 'someday', 'archive', 'nextWeek', null])
      expect(isFrequencyTab(id)).toBe(false);
  });
});

describe('Daily / Weekly / Monthly dates', () => {
  it('Daily is today, Weekly the next 7 days, Monthly to the same date next month', () => {
    const layout = tabLayout(d('2026-12-07'), BROAD);
    expect(layout.ranges.get('daily')).toEqual({ start: '2026-12-07', end: '2026-12-07' });
    expect(layout.ranges.get('weekly')).toEqual({ start: '2026-12-08', end: '2026-12-14' });
    expect(layout.ranges.get('monthly')).toEqual({ start: '2026-12-15', end: '2027-01-07' });
    expect(layout.ranges.get('someday')).toEqual({ start: '2027-01-08', end: null });
    expect(layout.ranges.get('archive')).toBeNull();
  });

  it('a month from January 31st is the end of February', () => {
    const layout = tabLayout(d('2027-01-31'), BROAD);
    expect(layout.ranges.get('monthly')).toEqual({ start: '2027-02-08', end: '2027-02-28' });
  });

  it('files past dates on Daily', () => {
    expect(tabForDate(d('2026-11-01'), d('2026-12-07'), BROAD)).toBe('daily');
    expect(tabForDate(d('2026-12-14'), d('2026-12-07'), BROAD)).toBe('weekly');
    expect(tabForDate(d('2026-12-15'), d('2026-12-07'), BROAD)).toBe('monthly');
  });
});
