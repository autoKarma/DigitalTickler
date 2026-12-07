/** Shared fixtures for the advance tests. */
import { fixedClock } from '../clock';
import { createCard, type Card } from '../model/card';
import { defaultCategories } from '../model/category';
import { sequentialIds, type ModelContext } from '../model/ids';
import { localDate } from '../model/localDate';
import type { TabSettings } from '../tabs/engine';

export const d = localDate;
export const SETTINGS: TabSettings = { mode: 'daysSeasons', weekStartsOn: 0, showMonthTabs: false };
export const MONTHS_ON: TabSettings = { ...SETTINGS, showMonthTabs: true };
export const CLASSIC: TabSettings = { ...SETTINGS, mode: 'classic' };
export const BROAD: TabSettings = { ...SETTINGS, mode: 'broad' };

export function testCtx(now = '2026-12-02T12:00:00Z'): ModelContext {
  return { clock: fixedClock(now), newId: sequentialIds('x') };
}

export const CATEGORIES = defaultCategories(testCtx());

let n = 0;
/** An active card with a fresh id. */
export function active(overrides: Partial<Card> & Pick<Card, 'categoryId'>): Card {
  n += 1;
  return {
    ...createCard({ title: `Card ${String(n)}`, status: 'active', ...overrides }, testCtx()),
    id: `card-${String(n)}`,
  };
}
