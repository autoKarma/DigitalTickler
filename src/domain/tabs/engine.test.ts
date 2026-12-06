import { describe, expect, it } from 'vitest';
import { localDate, type LocalDate } from '../model/localDate';
import type { Weekday } from '../model/recurrence';
import { addDays } from './dates';
import {
  dateRangeForTab,
  findTab,
  tabForDate,
  tabLayout,
  tabsForMode,
  type DateRange,
  type TabSettings,
} from './engine';

const d = localDate;
const DEFAULT: TabSettings = { mode: 'daysSeasons', weekStartsOn: 0, showMonthTabs: false };
const MONTHS_ON: TabSettings = { ...DEFAULT, showMonthTabs: true };

const range = (start: string, end: string | null): DateRange => ({
  start: d(start),
  end: end === null ? null : d(end),
});

describe('tabsForMode (Days + Seasons)', () => {
  it('lists 16 tabs front to back by default', () => {
    expect(tabsForMode(DEFAULT).map((t) => t.id)).toEqual([
      'sun',
      'mon',
      'tue',
      'wed',
      'thu',
      'fri',
      'sat',
      'nextWeek',
      'thisMonth',
      'nextMonth',
      'spring',
      'summer',
      'fall',
      'winter',
      'someday',
      'archive',
    ]);
  });

  it('numbers the tabs in order', () => {
    expect(tabsForMode(DEFAULT).map((t) => t.order)).toEqual([...Array(16).keys()]);
  });

  it('colors day tabs pink, future tabs blue and the archive purple (WL 5, 6)', () => {
    const colors = Object.fromEntries(tabsForMode(DEFAULT).map((t) => [t.id, t.colorId]));
    expect(colors.sun).toBe('day');
    expect(colors.sat).toBe('day');
    expect(colors.nextWeek).toBe('future');
    expect(colors.winter).toBe('future');
    expect(colors.someday).toBe('future');
    expect(colors.archive).toBe('archive');
  });

  it('has the agreed labels and short names', () => {
    const tabs = tabsForMode(MONTHS_ON);
    const short = Object.fromEntries(tabs.map((t) => [t.id, t.abbreviation]));
    const label = Object.fromEntries(tabs.map((t) => [t.id, t.label]));
    expect(short).toEqual({
      sun: 'Sun',
      mon: 'Mon',
      tue: 'Tue',
      wed: 'Wed',
      thu: 'Thu',
      fri: 'Fri',
      sat: 'Sat',
      nextWeek: 'NxWk',
      thisMonth: 'ThisMo',
      nextMonth: 'NxMo',
      jan: 'Jan',
      feb: 'Feb',
      mar: 'Mar',
      apr: 'Apr',
      may: 'May',
      jun: 'Jun',
      jul: 'Jul',
      aug: 'Aug',
      sep: 'Sep',
      oct: 'Oct',
      nov: 'Nov',
      dec: 'Dec',
      spring: 'Spr',
      summer: 'Sum',
      fall: 'Fall',
      winter: 'Win',
      someday: 'Smdy',
      archive: 'Arch',
    });
    expect(label.sun).toBe('Sunday');
    expect(label.nextWeek).toBe('Next week');
    expect(label.thisMonth).toBe('This month');
    expect(label.sep).toBe('September');
    expect(label.fall).toBe('Fall');
    expect(label.someday).toBe('Someday');
    expect(label.archive).toBe('Archive');
  });

  it('starts the day tabs on the configured first day of the week', () => {
    const ids = tabsForMode({ ...DEFAULT, weekStartsOn: 1 }).map((t) => t.id);
    expect(ids.slice(0, 7)).toEqual(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
  });

  it('adds Jan–Dec after Next month when month tabs are on', () => {
    const ids = tabsForMode(MONTHS_ON).map((t) => t.id);
    expect(ids).toHaveLength(28);
    expect(ids.slice(9, 23)).toEqual([
      'nextMonth',
      'jan',
      'feb',
      'mar',
      'apr',
      'may',
      'jun',
      'jul',
      'aug',
      'sep',
      'oct',
      'nov',
      'dec',
      'spring',
    ]);
  });

  it('reports modes that arrive later in Phase 10 as not available yet', () => {
    expect(() => tabsForMode({ ...DEFAULT, mode: 'broad' })).toThrow(/not available yet/);
  });
});

describe('findTab', () => {
  it('finds a tab by id, or undefined', () => {
    expect(findTab('someday', DEFAULT)?.abbreviation).toBe('Smdy');
    expect(findTab('jan', DEFAULT)).toBeUndefined();
    expect(findTab('jan', MONTHS_ON)?.label).toBe('January');
  });
});

describe('tabForDate — Wednesday 2026-12-02, week starts Sunday', () => {
  const today = d('2026-12-02');

  it.each([
    ['2026-11-20', 'wed', 'overdue: today'],
    ['2026-12-01', 'wed', 'yesterday: today'],
    ['2026-12-02', 'wed', 'today'],
    ['2026-12-03', 'thu', ''],
    ['2026-12-05', 'sat', ''],
    ['2026-12-06', 'sun', 'next week, but within 7 days (rolling)'],
    ['2026-12-08', 'tue', 'today + 6'],
    ['2026-12-09', 'nextWeek', 'today + 7'],
    ['2026-12-12', 'nextWeek', 'end of next week'],
    ['2026-12-13', 'thisMonth', ''],
    ['2026-12-31', 'thisMonth', ''],
    ['2027-01-01', 'nextMonth', ''],
    ['2027-01-31', 'nextMonth', ''],
    ['2027-02-01', 'winter', 'rest of this winter'],
    ['2027-02-28', 'winter', ''],
    ['2027-03-01', 'spring', ''],
    ['2027-05-31', 'spring', ''],
    ['2027-06-01', 'summer', ''],
    ['2027-08-31', 'summer', ''],
    ['2027-09-01', 'fall', ''],
    ['2027-11-30', 'fall', 'last day in range'],
    ['2027-12-01', 'someday', 'next winter is too far'],
    ['2028-01-15', 'someday', ''],
  ])('%s → %s %s', (date, tab) => {
    expect(tabForDate(d(date), today, DEFAULT)).toBe(tab);
  });

  it.each([
    ['2027-01-15', 'nextMonth'],
    ['2027-02-01', 'feb'],
    ['2027-04-10', 'apr'],
    ['2027-11-30', 'nov'],
    ['2027-12-01', 'someday'],
  ])('with month tabs: %s → %s', (date, tab) => {
    expect(tabForDate(d(date), today, MONTHS_ON)).toBe(tab);
  });
});

describe('dateRangeForTab — Wednesday 2026-12-02', () => {
  const today = d('2026-12-02');

  it('gives each day tab its single date in the rolling week', () => {
    expect(dateRangeForTab('wed', today, DEFAULT)).toEqual(range('2026-12-02', '2026-12-02'));
    expect(dateRangeForTab('tue', today, DEFAULT)).toEqual(range('2026-12-08', '2026-12-08'));
    expect(dateRangeForTab('sun', today, DEFAULT)).toEqual(range('2026-12-06', '2026-12-06'));
  });

  it('gives the future tabs their ranges', () => {
    expect(dateRangeForTab('nextWeek', today, DEFAULT)).toEqual(range('2026-12-09', '2026-12-12'));
    expect(dateRangeForTab('thisMonth', today, DEFAULT)).toEqual(range('2026-12-13', '2026-12-31'));
    expect(dateRangeForTab('nextMonth', today, DEFAULT)).toEqual(range('2027-01-01', '2027-01-31'));
    expect(dateRangeForTab('winter', today, DEFAULT)).toEqual(range('2027-02-01', '2027-02-28'));
    expect(dateRangeForTab('spring', today, DEFAULT)).toEqual(range('2027-03-01', '2027-05-31'));
    expect(dateRangeForTab('fall', today, DEFAULT)).toEqual(range('2027-09-01', '2027-11-30'));
    expect(dateRangeForTab('someday', today, DEFAULT)).toEqual(range('2027-12-01', null));
  });

  it('has no date range for the archive or an unknown tab', () => {
    expect(dateRangeForTab('archive', today, DEFAULT)).toBeNull();
    expect(dateRangeForTab('nope', today, DEFAULT)).toBeNull();
  });

  it('with month tabs: seasons, this month and next month tabs are filed by hand only', () => {
    expect(dateRangeForTab('spring', today, MONTHS_ON)).toBeNull();
    expect(dateRangeForTab('dec', today, MONTHS_ON)).toBeNull();
    expect(dateRangeForTab('jan', today, MONTHS_ON)).toBeNull();
    expect(dateRangeForTab('feb', today, MONTHS_ON)).toEqual(range('2027-02-01', '2027-02-28'));
    expect(dateRangeForTab('nov', today, MONTHS_ON)).toEqual(range('2027-11-01', '2027-11-30'));
  });
});

describe('calendar boundaries', () => {
  it('year end: Saturday 2026-12-26 (no "this month" left)', () => {
    const today = d('2026-12-26');
    expect(tabForDate(d('2026-12-31'), today, DEFAULT)).toBe('thu');
    expect(tabForDate(d('2027-01-01'), today, DEFAULT)).toBe('fri');
    expect(dateRangeForTab('nextWeek', today, DEFAULT)).toEqual(range('2027-01-02', '2027-01-02'));
    expect(dateRangeForTab('thisMonth', today, DEFAULT)).toBeNull();
    expect(dateRangeForTab('nextMonth', today, DEFAULT)).toEqual(range('2027-01-03', '2027-01-31'));
    expect(dateRangeForTab('someday', today, DEFAULT)).toEqual(range('2027-12-01', null));
  });

  it('next week running into next month: Wednesday 2027-01-27', () => {
    const today = d('2027-01-27');
    expect(dateRangeForTab('mon', today, DEFAULT)).toEqual(range('2027-02-01', '2027-02-01'));
    expect(dateRangeForTab('nextWeek', today, DEFAULT)).toEqual(range('2027-02-03', '2027-02-06'));
    expect(dateRangeForTab('thisMonth', today, DEFAULT)).toBeNull();
    expect(dateRangeForTab('nextMonth', today, DEFAULT)).toEqual(range('2027-02-07', '2027-02-28'));
  });

  it('week starting Monday: Sunday 2026-12-06 is the last day of the week', () => {
    const settings = { ...DEFAULT, weekStartsOn: 1 as Weekday };
    const today = d('2026-12-06');
    expect(dateRangeForTab('sat', today, settings)).toEqual(range('2026-12-12', '2026-12-12'));
    expect(dateRangeForTab('nextWeek', today, settings)).toEqual(range('2026-12-13', '2026-12-13'));
    expect(tabForDate(d('2026-12-14'), today, settings)).toBe('thisMonth');
  });

  it('leap day: Tuesday 2028-02-29', () => {
    const today = d('2028-02-29');
    expect(dateRangeForTab('mon', today, DEFAULT)).toEqual(range('2028-03-06', '2028-03-06'));
    expect(dateRangeForTab('nextWeek', today, DEFAULT)).toEqual(range('2028-03-07', '2028-03-11'));
    expect(dateRangeForTab('thisMonth', today, DEFAULT)).toBeNull();
    expect(dateRangeForTab('nextMonth', today, DEFAULT)).toEqual(range('2028-03-12', '2028-03-31'));
    expect(dateRangeForTab('spring', today, DEFAULT)).toEqual(range('2028-04-01', '2028-05-31'));
    expect(dateRangeForTab('winter', today, DEFAULT)).toEqual(range('2028-12-01', '2029-01-31'));
  });

  it('mid-winter: 2027-01-15 — the winter tab means next December', () => {
    const today = d('2027-01-15');
    expect(dateRangeForTab('winter', today, DEFAULT)).toEqual(range('2027-12-01', '2027-12-31'));
    expect(tabForDate(d('2028-01-01'), today, DEFAULT)).toBe('someday');
  });

  it('late fall: 2026-11-15 — this fall is over, so the fall tab is cut at the horizon', () => {
    const today = d('2026-11-15');
    expect(dateRangeForTab('winter', today, DEFAULT)).toEqual(range('2027-01-01', '2027-02-28'));
    expect(dateRangeForTab('fall', today, DEFAULT)).toEqual(range('2027-09-01', '2027-10-31'));
    expect(tabForDate(d('2027-11-01'), today, DEFAULT)).toBe('someday');
  });

  it('daylight saving changes do not shift any day (US 2026-03-08, 2026-11-01)', () => {
    expect(tabForDate(d('2026-03-08'), d('2026-03-07'), DEFAULT)).toBe('sun');
    expect(dateRangeForTab('sun', d('2026-10-31'), DEFAULT)).toEqual(
      range('2026-11-01', '2026-11-01'),
    );
  });
});

describe('every date has exactly one tab (property check)', () => {
  const allSettings: TabSettings[] = [
    DEFAULT,
    MONTHS_ON,
    { ...DEFAULT, weekStartsOn: 1 },
    { ...MONTHS_ON, weekStartsOn: 6 },
    { ...DEFAULT, mode: 'classic' },
  ];
  const DAYS_AHEAD = 400;

  // Every day from 2027-01-01 to 400 days past 2028-12-31, computed once.
  const calendar: LocalDate[] = [];
  for (let date = d('2027-01-01'); calendar.length < 731 + DAYS_AHEAD; date = addDays(date, 1)) {
    calendar.push(date);
  }

  const day = (i: number): LocalDate => {
    const date = calendar[i];
    if (date === undefined) throw new Error(`calendar has no day ${String(i)}`);
    return date;
  };

  const contains = (r: DateRange, date: LocalDate) =>
    r.start <= date && (r.end === null || date <= r.end);

  it.each(allSettings)(
    'holds for every day of 2027–2028 as "today", over the next 400 days: %o',
    (settings) => {
      for (let t = 0; t < 731; t += 1) {
        const today = day(t);
        const layout = tabLayout(today, settings);
        const ranges = [...layout.ranges.entries()].filter(
          (entry): entry is [string, DateRange] => entry[1] !== null,
        );
        for (const [, r] of ranges) {
          if (r.end !== null && r.start > r.end) throw new Error(`${today}: empty range kept`);
        }
        for (let offset = 0; offset < DAYS_AHEAD; offset += 1) {
          const date = day(t + offset);
          const owners = ranges.filter(([, r]) => contains(r, date)).map(([id]) => id);
          if (owners.length !== 1 || owners[0] !== layout.tabFor(date)) {
            throw new Error(
              `${today}: ${date} in [${owners.join(', ')}], tabFor=${layout.tabFor(date)}`,
            );
          }
          // Each of the coming days (a week; four in Classic) is a day tab for exactly that date.
          if (offset < (settings.mode === 'classic' ? 28 : 7)) {
            const r = layout.ranges.get(owners[0]);
            if (r?.start !== date || r.end !== date) {
              throw new Error(`${today}: ${date} is not a single-day tab`);
            }
          }
        }
      }
    },
    15_000,
  );
});
