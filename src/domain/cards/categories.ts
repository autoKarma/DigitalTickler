/**
 * Card types the user adds and edits in Settings (WL 5.9; part 7.3b, D-152, D-153). Built-in
 * types keep their names; any type can change its color, and a type that works like Recurring
 * can have a default frequency that a new card of that type starts with.
 */
import type { Card } from '../model/card';
import {
  createCustomCategory,
  type CardKind,
  type Category,
  type CategoryProblemCode,
} from '../model/category';
import { timestamp, type ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import { isHexColor } from '../model/problem';
import type { Frequency, RecurrenceRule, Weekday } from '../model/recurrence';
import { recurrencePresets } from '../recurrence/editing';

/** Longest type name: it has to fit on a type button and in the card's corner. */
export const CATEGORY_NAME_MAX = 24;

export type CategoryEditProblem =
  | Extract<CategoryProblemCode, 'nameRequired' | 'colorRequired' | 'invalidColor'>
  | 'nameTooLong'
  | 'nameTaken'
  | 'builtInName'
  | 'frequencyNotAllowed';

export type CategoryResult =
  { ok: true; category: Category } | { ok: false; problem: CategoryEditProblem };

const normal = (name: string) => name.trim().toLocaleLowerCase();

/** What is wrong with a type name, or null. `exceptId`: the type being renamed. */
export function categoryNameProblem(
  name: string,
  categories: readonly Category[],
  exceptId?: string,
): 'nameRequired' | 'nameTooLong' | 'nameTaken' | null {
  const trimmed = name.trim();
  if (trimmed === '') return 'nameRequired';
  if (trimmed.length > CATEGORY_NAME_MAX) return 'nameTooLong';
  const taken = categories.some((c) => c.id !== exceptId && normal(c.name) === normal(trimmed));
  return taken ? 'nameTaken' : null;
}

export interface NewCategoryInput {
  name: string;
  kind: CardKind;
  color: string;
  defaultFrequency?: Frequency | null;
}

/** A new custom type, last in the list. A frequency only stays on a repeating type. */
export function newCategory(
  input: NewCategoryInput,
  categories: readonly Category[],
  ctx: ModelContext,
): CategoryResult {
  const nameProblem = categoryNameProblem(input.name, categories);
  if (nameProblem) return { ok: false, problem: nameProblem };
  if (!isHexColor(input.color)) return { ok: false, problem: 'invalidColor' };
  const order = Math.max(-1, ...categories.map((c) => c.order)) + 1;
  const category = createCustomCategory(
    {
      name: input.name,
      kind: input.kind,
      color: input.color,
      defaultFrequency: input.kind === 'recurring' ? (input.defaultFrequency ?? null) : null,
      order,
    },
    ctx,
  );
  return { ok: true, category };
}

export interface CategoryChanges {
  name?: string;
  /** null: the theme's default (built-in types only). */
  color?: string | null;
  defaultFrequency?: Frequency | null;
}

/** A type with the user's changes, or what is wrong with them. Its kind never changes. */
export function editCategory(
  category: Category,
  changes: CategoryChanges,
  categories: readonly Category[],
  ctx: ModelContext,
): CategoryResult {
  let { name } = category;
  if (changes.name !== undefined && changes.name.trim() !== category.name) {
    if (category.builtIn) return { ok: false, problem: 'builtInName' };
    const nameProblem = categoryNameProblem(changes.name, categories, category.id);
    if (nameProblem) return { ok: false, problem: nameProblem };
    name = changes.name.trim();
  }
  let { color } = category;
  if (changes.color !== undefined) {
    if (changes.color === null && !category.builtIn) return { ok: false, problem: 'colorRequired' };
    if (changes.color !== null && !isHexColor(changes.color)) {
      return { ok: false, problem: 'invalidColor' };
    }
    color = changes.color?.toLowerCase() ?? null;
  }
  let { defaultFrequency } = category;
  if (changes.defaultFrequency !== undefined) {
    if (changes.defaultFrequency !== null && category.kind !== 'recurring') {
      return { ok: false, problem: 'frequencyNotAllowed' };
    }
    defaultFrequency = changes.defaultFrequency;
  }
  return {
    ok: true,
    category: { ...category, name, color, defaultFrequency, updatedAt: timestamp(ctx.clock) },
  };
}

/**
 * Where a custom type's cards can go when it is deleted (D-154): the other types that work
 * the same way, so the cards keep their schedules. The built-in one comes first.
 */
export function moveTargets(category: Category, categories: readonly Category[]): Category[] {
  return categories
    .filter((c) => c.id !== category.id && c.kind === category.kind)
    .sort((a, b) => Number(b.builtIn) - Number(a.builtIn) || a.order - b.order);
}

/** The repeat a new card of this type starts with (D-153), from today; null without one. */
export function defaultRuleFor(
  category: Category,
  today: LocalDate,
  weekStart: Weekday,
): RecurrenceRule | null {
  const freq = category.defaultFrequency;
  if (category.kind !== 'recurring' || freq === null) return null;
  return recurrencePresets(today, weekStart).find((p) => p.id === freq)?.rule ?? null;
}

/**
 * What changes when a card is given this type in the editor: the type, and the type's
 * default repeat if the card has no repeat yet (D-153).
 */
export function typeChange(
  card: Card,
  category: Category,
  today: LocalDate,
  weekStart: Weekday,
): Partial<Card> {
  const rule = card.recurrence === null ? defaultRuleFor(category, today, weekStart) : null;
  return rule ? { categoryId: category.id, recurrence: rule } : { categoryId: category.id };
}
