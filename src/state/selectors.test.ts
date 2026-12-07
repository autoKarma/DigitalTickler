import { describe, expect, it } from 'vitest';
import {
  createCard,
  createCustomCategory,
  defaultCategories,
  defaultSettings,
  localDate as d,
  type Card,
  type CardInput,
  type Settings,
} from '@domain/model';
import { testCtx } from '../test/db';
import { boxSections, latestDraft, themeSettings } from './selectors';

const ctx = testCtx();
const categories = defaultCategories(ctx);
const settings: Settings = { ...defaultSettings(), firstRunDone: true };
// Thursday.
const today = d('2026-12-03');

function card(input: Partial<CardInput> = {}): Card {
  return createCard({ categoryId: 'oneTime', title: 'A card', status: 'active', ...input }, ctx);
}

function cardsIn(sections: ReturnType<typeof boxSections>, id: string): string[] {
  return sections.find((s) => s.id === id)?.cards.map((c) => c.categoryId) ?? [];
}

describe('boxSections', () => {
  it("lists the mode's tabs front to back, with short names and divider colors", () => {
    const sections = boxSections(settings, categories, [], today);
    expect(sections.map((s) => s.abbr)).toEqual(
      'Sun Mon Tue Wed Thu Fri Sat NxWk ThisMo NxMo Spr Sum Fall Win Smdy Arch'.split(' '),
    );
    expect(sections[4]).toMatchObject({ id: 'thu', label: 'Thursday', colorId: 'day' });
    expect(sections.at(-2)).toMatchObject({ colorId: 'future' });
    expect(sections.at(-1)).toMatchObject({ id: 'archive', colorId: 'archive' });
    expect(sections.every((s) => s.cards.length === 0)).toBe(true);
  });

  it('adds the month tabs when they are turned on', () => {
    const sections = boxSections({ ...settings, showMonthTabs: true }, categories, [], today);
    expect(sections.map((s) => s.abbr)).toContain('Jan');
    expect(sections).toHaveLength(28);
  });

  it('keeps a card filed behind a month tab behind its season while month tabs are off (D-145)', () => {
    const april = card({ tabId: 'apr' });
    const behind = (on: boolean) =>
      boxSections({ ...settings, showMonthTabs: on }, categories, [april], today)
        .filter((s) => s.cards.length > 0)
        .map((s) => s.id);
    expect(behind(false)).toEqual(['spring']);
    expect(behind(true)).toEqual(['apr']);
  });

  it('puts each card behind the tab it belongs to today', () => {
    const sections = boxSections(
      settings,
      categories,
      [
        card({ dueDate: d('2026-12-05'), categoryId: 'recurring' }),
        card({ dueDate: d('2026-12-01') }),
        card({ categoryId: 'daily' }),
        card({ tabId: 'someday', categoryId: 'idea' }),
        card({ tabId: 'nextMonth' }),
        card({ status: 'archived', categoryId: 'project' }),
      ],
      today,
    );
    expect(cardsIn(sections, 'sat')).toEqual(['recurring']);
    expect(cardsIn(sections, 'thu')).toEqual(['oneTime', 'daily']);
    expect(cardsIn(sections, 'someday')).toEqual(['idea']);
    expect(cardsIn(sections, 'nextMonth')).toEqual(['oneTime']);
    expect(cardsIn(sections, 'archive')).toEqual(['project']);
  });

  it('leaves out drafts, done cards, unfiled cards and cards of unknown categories', () => {
    const sections = boxSections(
      settings,
      categories,
      [
        card({ status: 'draft', dueDate: today }),
        card({ status: 'done', dueDate: today }),
        card({ tabId: null }),
        card({ categoryId: 'gone', dueDate: today }),
      ],
      today,
    );
    expect(sections.flatMap((s) => s.cards)).toEqual([]);
  });

  it('shows custom-category cards in their own category', () => {
    const chores = createCustomCategory(
      { name: 'Chores', kind: 'oneTime', color: '#88cc88', order: 5 },
      ctx,
    );
    const sections = boxSections(
      settings,
      [...categories, chores],
      [card({ categoryId: chores.id, dueDate: today })],
      today,
    );
    expect(cardsIn(sections, 'thu')).toEqual([chores.id]);
  });
});

describe('themeSettings', () => {
  it('passes on the colors the user chose, the handwriting and the card text size', () => {
    const chores = createCustomCategory(
      { name: 'Chores', kind: 'oneTime', color: '#88cc88', order: 5 },
      ctx,
    );
    const theme = themeSettings(
      { ...settings, tabColors: { day: '#ffccdd' }, handwriting: true, fontScale: 1.5 },
      [...categories, chores],
    );
    expect(theme).toEqual({
      categoryColors: { [chores.id]: '#88cc88' },
      tabColors: { day: '#ffccdd' },
      handwriting: true,
      fontScale: 1.5,
      mode: 'daysSeasons',
    });
  });
});

describe('latestDraft', () => {
  it('finds the most recently changed draft', () => {
    const older = { ...card({ status: 'draft' }), updatedAt: '2026-12-01T10:00:00.000Z' };
    const newer = { ...card({ status: 'draft' }), updatedAt: '2026-12-02T10:00:00.000Z' };
    const active = { ...card(), updatedAt: '2026-12-03T10:00:00.000Z' };
    expect(latestDraft([older, active, newer])).toBe(newer);
    expect(latestDraft([newer, older])).toBe(newer);
    expect(latestDraft([active])).toBeUndefined();
  });
});
