import { describe, expect, it } from 'vitest';
import { defaultSettings, SCHEMA_VERSION, settingsProblems, type Settings } from './settings';

describe('defaultSettings', () => {
  it('matches the wish list defaults', () => {
    expect(defaultSettings()).toEqual<Settings>({
      schemaVersion: SCHEMA_VERSION,
      mode: 'daysSeasons',
      showMonthTabs: false,
      weekStartsOn: 0,
      reviewDay: 0,
      cardsPerView: 8,
      autoCondense: false,
      fontScale: 1,
      routineTextSize: 'asCards',
      folderView: 'cards',
      cardsView: 'list',
      handwriting: false,
      tabColors: {},
      metrics: {
        enabled: true,
        resetInterval: 'auto',
        completeColor: null,
        skipColor: null,
        display: 'ratio',
      },
      hardToStart: { ask: true, afterSkips: 3 },
      dayPartNames: { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' },
      dayPartChoices: false,
      firstRunDone: false,
    });
    expect(settingsProblems(defaultSettings())).toEqual([]);
  });

  it('is at schema version 12', () => {
    expect(SCHEMA_VERSION).toBe(12);
  });

  it('returns a fresh object each time', () => {
    const a = defaultSettings();
    a.metrics.enabled = false;
    expect(defaultSettings().metrics.enabled).toBe(true);
  });
});

describe('settingsProblems', () => {
  const codes = (overrides: Partial<Settings>) =>
    settingsProblems({ ...defaultSettings(), ...overrides }).map((p) => p.code);

  it('rejects an unknown mode', () => {
    expect(codes({ mode: 'weekly' as never })).toEqual(['invalidMode']);
  });

  it('accepts the other two modes', () => {
    expect(codes({ mode: 'classic' })).toEqual([]);
    expect(codes({ mode: 'broad' })).toEqual([]);
  });

  it('checks week start and review day are weekdays 0–6', () => {
    expect(codes({ weekStartsOn: 1 })).toEqual([]);
    expect(codes({ weekStartsOn: 7 as never })).toEqual(['invalidWeekStart']);
    expect(codes({ reviewDay: -1 as never })).toEqual(['invalidReviewDay']);
  });

  it('needs at least one card per view, a whole number', () => {
    expect(codes({ cardsPerView: 0 })).toEqual(['invalidCardsPerView']);
    expect(codes({ cardsPerView: 2.5 })).toEqual(['invalidCardsPerView']);
  });

  it('needs the "hard to start" nudge to be on or off, after at least one skip (D-171)', () => {
    expect(codes({ hardToStart: { ask: false, afterSkips: 10 } })).toEqual([]);
    expect(codes({ hardToStart: { ask: true, afterSkips: 0 } })).toEqual(['invalidHardToStart']);
    expect(
      codes({ dayPartNames: { morning: 'Early', afternoon: 'Work', evening: 'Home' } }),
    ).toEqual([]);
    expect(codes({ dayPartNames: { morning: '', afternoon: 'Work', evening: 'Home' } })).toEqual([
      'invalidDayPartNames',
    ]);
    expect(codes({ dayPartChoices: true })).toEqual([]);
    expect(codes({ dayPartChoices: 'yes' as never })).toEqual(['invalidDayPartChoices']);
    expect(codes({ hardToStart: { ask: true, afterSkips: 2.5 } })).toEqual(['invalidHardToStart']);
    expect(codes({ hardToStart: { ask: 'yes', afterSkips: 3 } as never })).toEqual([
      'invalidHardToStart',
    ]);
    expect(codes({ hardToStart: undefined as never })).toEqual(['invalidHardToStart']);
  });

  it('keeps the font scale between 0.75 and 2', () => {
    expect(codes({ fontScale: 0.75 })).toEqual([]);
    expect(codes({ fontScale: 2 })).toEqual([]);
    expect(codes({ fontScale: 0.5 })).toEqual(['invalidFontScale']);
    expect(codes({ fontScale: 2.5 })).toEqual(['invalidFontScale']);
  });

  it('checks tab and metric colors', () => {
    expect(codes({ tabColors: { day: '#ffccdd' } })).toEqual([]);
    expect(codes({ tabColors: { day: 'pink' } })).toEqual(['invalidColor']);
    expect(
      codes({
        metrics: {
          enabled: true,
          resetInterval: 'auto',
          completeColor: '#123',
          skipColor: 'grey',
          display: 'ratio',
        },
      }),
    ).toEqual(['invalidColor']);
  });

  it('checks the metrics reset interval', () => {
    expect(
      codes({
        metrics: {
          enabled: true,
          resetInterval: 'weekly' as never,
          completeColor: null,
          skipColor: null,
          display: 'ratio',
        },
      }),
    ).toEqual(['invalidResetInterval']);
  });

  it('checks how the metrics numbers are shown', () => {
    expect(codes({ metrics: { ...defaultSettings().metrics, display: 'percent' } })).toEqual([]);
    expect(codes({ routineTextSize: 'large' })).toEqual([]);
    expect(codes({ routineTextSize: 'asCards' })).toEqual([]);
    expect(codes({ routineTextSize: 'huge' as never })).toEqual(['invalidRoutineTextSize']);
    expect(codes({ folderView: 'grid' as never })).toEqual(['invalidFolderView']);
    expect(
      codes({ metrics: { ...defaultSettings().metrics, display: 'fraction' as never } }),
    ).toEqual(['invalidMetricsDisplay']);
  });
});
