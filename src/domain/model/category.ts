/**
 * Card categories (WL 5, 7.3). A category's *kind* decides how its cards behave; its
 * color and name are what the user sees. Built-in categories leave `color` null so the
 * theme's default pastel is used; custom categories always carry their own color.
 */
import { timestamp, type ModelContext, type Timestamp } from './ids';
import { isFilled, isHexColor, problem, type Problem } from './problem';
import { FREQUENCIES, type Frequency } from './recurrence';

export const BUILT_IN_CATEGORY_IDS = ['daily', 'recurring', 'oneTime', 'idea', 'project'] as const;
export type BuiltInCategoryId = (typeof BUILT_IN_CATEGORY_IDS)[number];

/** How a card behaves. Each built-in category is its own kind; custom ones pick one. */
export type CardKind = BuiltInCategoryId;
export const CARD_KINDS: readonly CardKind[] = BUILT_IN_CATEGORY_IDS;

export type CategoryId = BuiltInCategoryId | (string & {});

export interface Category {
  id: CategoryId;
  name: string;
  kind: CardKind;
  /** Base color (`#rrggbb`); null = the theme default for a built-in category. */
  color: string | null;
  /** Recurring categories only: frequency pre-selected on new cards (WL 5.9). */
  defaultFrequency: Frequency | null;
  builtIn: boolean;
  /** Position in the category picker. */
  order: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

const BUILT_IN_NAMES: Record<BuiltInCategoryId, string> = {
  daily: 'Daily',
  recurring: 'Recurring',
  oneTime: 'One-time',
  idea: 'Idea',
  project: 'Project',
};

export function isCardKind(value: unknown): value is CardKind {
  return (CARD_KINDS as readonly unknown[]).includes(value);
}

export function defaultCategories(ctx: ModelContext): Category[] {
  const now = timestamp(ctx.clock);
  return BUILT_IN_CATEGORY_IDS.map((id, order) => ({
    id,
    name: BUILT_IN_NAMES[id],
    kind: id,
    color: null,
    defaultFrequency: null,
    builtIn: true,
    order,
    createdAt: now,
    updatedAt: now,
  }));
}

export interface CustomCategoryInput {
  name: string;
  kind: CardKind;
  color: string;
  defaultFrequency?: Frequency | null;
  order: number;
}

export function createCustomCategory(input: CustomCategoryInput, ctx: ModelContext): Category {
  const now = timestamp(ctx.clock);
  return {
    id: ctx.newId(),
    name: input.name.trim(),
    kind: input.kind,
    color: input.color.toLowerCase(),
    defaultFrequency: input.defaultFrequency ?? null,
    builtIn: false,
    order: input.order,
    createdAt: now,
    updatedAt: now,
  };
}

export type CategoryProblemCode =
  | 'nameRequired'
  | 'invalidKind'
  | 'colorRequired'
  | 'invalidColor'
  | 'invalidFrequency'
  | 'frequencyNotAllowed';

export function categoryProblems(category: Category): Problem<CategoryProblemCode>[] {
  const problems: Problem<CategoryProblemCode>[] = [];
  if (!isFilled(category.name)) problems.push(problem('nameRequired', 'name'));
  if (!isCardKind(category.kind)) problems.push(problem('invalidKind', 'kind'));
  if (category.color === null) {
    if (!category.builtIn) problems.push(problem('colorRequired', 'color'));
  } else if (!isHexColor(category.color)) {
    problems.push(problem('invalidColor', 'color'));
  }
  const freq = category.defaultFrequency;
  if (freq !== null) {
    if (!(FREQUENCIES as readonly string[]).includes(freq)) {
      problems.push(problem('invalidFrequency', 'defaultFrequency'));
    } else if (category.kind !== 'recurring') {
      problems.push(problem('frequencyNotAllowed', 'defaultFrequency'));
    }
  }
  return problems;
}

/** The behavior kind of a category, or undefined if the category does not exist. */
export function kindOf(
  categoryId: CategoryId,
  categories: readonly Category[],
): CardKind | undefined {
  return categories.find((c) => c.id === categoryId)?.kind;
}
