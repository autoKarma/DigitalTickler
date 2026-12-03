/**
 * Checks records before they are stored. The domain validators assume a well-typed
 * record, so untrusted input (a backup file) first gets a shape check: it must be an
 * object with every field the factories create.
 */
import { fixedClock } from '@domain/clock';
import {
  cardProblems,
  categoryProblems,
  completionProblems,
  createCard,
  createCompletion,
  createRoutine,
  createZone,
  createCustomCategory,
  defaultSettings,
  localDate,
  routineProblems,
  sequentialIds,
  settingsProblems,
  zoneProblems,
  type Card,
  type Category,
  type CompletionRecord,
  type ModelContext,
  type Problem,
  type Routine,
  type Settings,
  type Zone,
} from '@domain/model';

export type StoredEntity =
  'settings' | 'categories' | 'cards' | 'completions' | 'routines' | 'zones';

interface EntityTypes {
  settings: Settings;
  categories: Category;
  cards: Card;
  completions: CompletionRecord;
  routines: Routine;
  zones: Zone;
}

const ctx: ModelContext = { clock: fixedClock('2000-01-01T00:00:00Z'), newId: sequentialIds() };

/** A sample of each entity, from its factory: the source of the required field names. */
const SAMPLES: Record<StoredEntity, object> = {
  settings: defaultSettings(),
  categories: createCustomCategory({ name: 'c', kind: 'idea', color: '#000000', order: 0 }, ctx),
  cards: createCard({ categoryId: 'oneTime' }, ctx),
  completions: createCompletion(
    { cardId: 'c', date: localDate('2000-01-01'), outcome: 'completed' },
    ctx,
  ),
  routines: createRoutine({ name: 'r' }, ctx),
  zones: createZone({ name: 'z' }, ctx),
};

const VALIDATORS: { [K in StoredEntity]: (record: EntityTypes[K]) => Problem[] } = {
  settings: settingsProblems,
  categories: categoryProblems,
  cards: cardProblems,
  completions: completionProblems,
  routines: routineProblems,
  zones: zoneProblems,
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Problems with a record of the given entity; empty means it may be stored. */
export function recordProblems(entity: StoredEntity, value: unknown): Problem[] {
  if (!isPlainObject(value)) return [{ code: 'notAnObject', field: '' }];
  const missing = Object.keys(SAMPLES[entity]).filter((key) => !(key in value));
  if (missing.length > 0) return missing.map((field) => ({ code: 'missingField', field }));
  if ('id' in value && (typeof value.id !== 'string' || value.id === '')) {
    return [{ code: 'invalidId', field: 'id' }];
  }
  try {
    // The shape check above makes the record safe to hand to the domain validator.
    return (VALIDATORS[entity] as (record: unknown) => Problem[])(value);
  } catch {
    // A field of the wrong type made a validator throw.
    return [{ code: 'malformed', field: '' }];
  }
}

/** Thrown when a repository is asked to store an invalid record. */
export class InvalidRecordError extends Error {
  constructor(
    readonly entity: StoredEntity,
    readonly problems: Problem[],
  ) {
    super(`Invalid ${entity} record: ${problems.map((p) => `${p.code}(${p.field})`).join(', ')}`);
    this.name = 'InvalidRecordError';
  }
}

export function assertValid<K extends StoredEntity>(entity: K, value: EntityTypes[K]): void {
  const problems = recordProblems(entity, value);
  if (problems.length > 0) throw new InvalidRecordError(entity, problems);
}
