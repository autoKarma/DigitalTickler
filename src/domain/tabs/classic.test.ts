import { describe, expect, it } from 'vitest';
import { localDate } from '../model/localDate';
import { dayOfMonthOf, dayOfMonthTabId, dayTabsEnd } from './classic';
import { dateRangeForTab, tabForDate, tabLayout, tabsForMode, type TabSettings } from './engine';

const d = localDate;
const CLASSIC: TabSettings = { mode: 'classic', weekStartsOn: 0, showMonthTabs: false };

const single = (date: string) => ({ start: d(date), end: d(date) });

describe('Classic tabs (WL 4.2)', () => {
  it('lists 1–31, Jan–Dec, Someday and Archive front to back', () => {
    const tabs = tabsForMode(CLASSIC);
    expect(tabs.map((t) => t.id)).toEqual([
      ...Array.from({ length: 31 }, (_, i) => `d${String(i + 1)}`),
      ...'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '),
      'someday',
      'archive',
    ]);
    expect(tabs.map((t) => t.order)).toEqual([...Array(45).keys()]);
  });

  it('labels and colors the tabs', () => {
    const byId = new Map(tabsForMode(CLASSIC).map((t) => [t.id, t]));
    expect(byId.get('d1')).toMatchObject({ label: '1', abbreviation: '1', colorId: 'day' });
    expect(byId.get('d31')).toMatchObject({ label: '31', colorId: 'day' });
    expect(byId.get('sep')).toMatchObject({
      label: 'September',
      abbreviation: 'Sep',
      colorId: 'future',
    });
    expect(byId.get('someday')?.colorId).toBe('future');
    expect(byId.get('archive')?.colorId).toBe('archive');
  });

  it('always shows the month tabs, whatever showMonthTabs says', () => {
    expect(tabsForMode({ ...CLASSIC, showMonthTabs: true })).toEqual(tabsForMode(CLASSIC));
  });
});

describe('day tab ids', () => {
  it('maps days to ids and back', () => {
    expect(dayOfMonthTabId(7)).toBe('d7');
    expect(dayOfMonthOf('d7')).toBe(7);
    expect(dayOfMonthOf('d31')).toBe(31);
  });

  it('is null for other tabs', () => {
    for (const id of ['d0', 'd32', 'd07', 'mon', 'jan', 'someday', 'd'])
      expect(dayOfMonthOf(id)).toBeNull();
  });
});

describe('Classic ranges — Tuesday 2026-04-14', () => {
  const today = d('2026-04-14');
  const range = (tabId: string) => dateRangeForTab(tabId, today, CLASSIC);

  it('puts today and the rest of this month on their own day tabs', () => {
    expect(range('d14')).toEqual(single('2026-04-14'));
    expect(range('d30')).toEqual(single('2026-04-30'));
  });

  it('puts the earlier days on next month', () => {
    expect(range('d1')).toEqual(single('2026-05-01'));
    expect(range('d13')).toEqual(single('2026-05-13'));
  });

  it('leaves a day the month lacks empty (31 in April)', () => {
    expect(range('d31')).toBeNull();
  });

  it('puts the rest of next month behind its month tab', () => {
    expect(range('may')).toEqual({ start: d('2026-05-14'), end: d('2026-05-31') });
  });

  it('gives months 2–12 ahead their month tabs, this month being next year', () => {
    expect(range('jun')).toEqual({ start: d('2026-06-01'), end: d('2026-06-30') });
    expect(range('mar')).toEqual({ start: d('2027-03-01'), end: d('2027-03-31') });
    expect(range('apr')).toEqual({ start: d('2027-04-01'), end: d('2027-04-30') });
  });

  it('puts everything after that in Someday, and Archive has no dates', () => {
    expect(range('someday')).toEqual({ start: d('2027-05-01'), end: null });
    expect(range('archive')).toBeNull();
  });

  it('files past dates on today', () => {
    expect(tabForDate(d('2026-03-02'), today, CLASSIC)).toBe('d14');
  });

  it('files dates on their tabs', () => {
    expect(tabForDate(d('2026-05-13'), today, CLASSIC)).toBe('d13');
    expect(tabForDate(d('2026-05-14'), today, CLASSIC)).toBe('may');
    expect(tabForDate(d('2027-04-30'), today, CLASSIC)).toBe('apr');
    expect(tabForDate(d('2027-05-01'), today, CLASSIC)).toBe('someday');
  });
});

describe('Classic month ends', () => {
  it('ends the day tabs the day before today comes round again', () => {
    expect(dayTabsEnd(d('2026-04-14'))).toBe('2026-05-13');
    expect(dayTabsEnd(d('2026-04-01'))).toBe('2026-04-30');
    expect(dayTabsEnd(d('2026-12-20'))).toBe('2027-01-19');
  });

  it('runs to the end of next month when it lacks today’s day', () => {
    expect(dayTabsEnd(d('2026-01-31'))).toBe('2026-02-28');
    expect(dayTabsEnd(d('2026-01-29'))).toBe('2026-02-28');
    expect(dayTabsEnd(d('2028-01-30'))).toBe('2028-02-29');
    expect(dayTabsEnd(d('2026-03-31'))).toBe('2026-04-30');
  });

  it('on January 31st, next month is all on day tabs and its month tab has no dates', () => {
    const layout = tabLayout(d('2026-01-31'), CLASSIC);
    expect(layout.ranges.get('d31')).toEqual(single('2026-01-31'));
    expect(layout.ranges.get('d28')).toEqual(single('2026-02-28'));
    expect(layout.ranges.get('d29')).toBeNull();
    expect(layout.ranges.get('d30')).toBeNull();
    expect(layout.ranges.get('feb')).toBeNull();
    expect(layout.ranges.get('mar')).toEqual({ start: d('2026-03-01'), end: d('2026-03-31') });
    expect(layout.ranges.get('jan')).toEqual({ start: d('2027-01-01'), end: d('2027-01-31') });
  });

  it('in a leap year, February 29th gets a tab', () => {
    const layout = tabLayout(d('2028-02-10'), CLASSIC);
    expect(layout.ranges.get('d29')).toEqual(single('2028-02-29'));
    expect(layout.ranges.get('d30')).toBeNull();
    expect(layout.ranges.get('mar')).toEqual({ start: d('2028-03-10'), end: d('2028-03-31') });
    expect(layout.ranges.get('d9')).toEqual(single('2028-03-09'));
  });

  it('on the 1st, every day of this month is on a day tab', () => {
    const layout = tabLayout(d('2026-06-01'), CLASSIC);
    expect(layout.ranges.get('d1')).toEqual(single('2026-06-01'));
    expect(layout.ranges.get('d30')).toEqual(single('2026-06-30'));
    expect(layout.ranges.get('d31')).toBeNull();
    expect(layout.ranges.get('jul')).toEqual({ start: d('2026-07-01'), end: d('2026-07-31') });
  });

  it('rolls over the year end', () => {
    const layout = tabLayout(d('2026-12-20'), CLASSIC);
    expect(layout.ranges.get('d19')).toEqual(single('2027-01-19'));
    expect(layout.ranges.get('jan')).toEqual({ start: d('2027-01-20'), end: d('2027-01-31') });
    expect(layout.ranges.get('dec')).toEqual({ start: d('2027-12-01'), end: d('2027-12-31') });
    expect(layout.ranges.get('someday')).toEqual({ start: d('2028-01-01'), end: null });
  });
});
