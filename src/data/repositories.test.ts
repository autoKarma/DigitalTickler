import {
  createCard,
  createCompletion,
  createCustomCategory,
  createRoutine,
  createZone,
  defaultSettings,
  localDate,
  zoneTask,
  type Card,
} from '@domain/model';
import { freshDb, testCtx } from '../test/db';
import { createRepositories, IntegrityError, type Repositories } from './repositories';
import { InvalidRecordError } from './validate';

const d = localDate;
const ctx = testCtx();
let repos: Repositories;

beforeEach(async () => {
  repos = createRepositories(await freshDb());
});

function card(overrides: Partial<Card> = {}): Card {
  return createCard(
    { categoryId: 'oneTime', title: 'A card', status: 'active', ...overrides },
    ctx,
  );
}

describe('settings', () => {
  it('reads the seeded defaults and saves changes', async () => {
    expect(await repos.settings.get()).toEqual(defaultSettings());
    await repos.settings.save({ ...defaultSettings(), reviewDay: 6 });
    expect((await repos.settings.get()).reviewDay).toBe(6);
  });

  it('refuses invalid settings', async () => {
    await expect(repos.settings.save({ ...defaultSettings(), cardsPerView: 0 })).rejects.toThrow(
      InvalidRecordError,
    );
  });
});

describe('categories', () => {
  const custom = () =>
    createCustomCategory({ name: 'Garden', kind: 'recurring', color: '#a3d9a5', order: 10 }, ctx);

  it('lists in picker order and saves custom categories', async () => {
    const garden = custom();
    await repos.categories.save(garden);
    expect(await repos.categories.get(garden.id)).toEqual(garden);
    expect((await repos.categories.list()).map((c) => c.id).at(-1)).toBe(garden.id);
  });

  it('refuses an invalid category', async () => {
    await expect(repos.categories.save({ ...custom(), color: null })).rejects.toMatchObject({
      entity: 'categories',
      problems: [{ code: 'colorRequired', field: 'color' }],
    });
  });

  it('deletes an unused custom category, but not a used or built-in one', async () => {
    const garden = custom();
    const unused = custom();
    await repos.categories.save(garden);
    await repos.categories.save(unused);
    await repos.cards.save(card({ categoryId: garden.id }));

    await expect(repos.categories.delete('daily')).rejects.toMatchObject({
      code: 'builtInCategory',
    });
    await expect(repos.categories.delete(garden.id)).rejects.toMatchObject({
      code: 'categoryInUse',
    });
    await repos.categories.delete(unused.id);
    await repos.categories.delete('no-such-id');
    expect(await repos.categories.get(unused.id)).toBeUndefined();
    expect(await repos.categories.get(garden.id)).toBeDefined();
  });

  it('moves a custom category’s cards to another one and deletes it in one go (D-154)', async () => {
    const garden = custom();
    await repos.categories.save(garden);
    const mine = [card({ categoryId: garden.id }), card({ categoryId: garden.id })];
    const other = card({ categoryId: 'oneTime' });
    await repos.cards.saveMany([...mine, other]);

    const moved = await repos.categories.deleteMovingCards(
      garden.id,
      'recurring',
      '2026-12-06T09:00:00.000Z',
    );
    expect(moved.map((c) => c.id).sort()).toEqual(mine.map((c) => c.id).sort());
    expect(moved.every((c) => c.categoryId === garden.id)).toBe(true);
    expect(await repos.categories.get(garden.id)).toBeUndefined();
    for (const c of mine) {
      expect(await repos.cards.get(c.id)).toMatchObject({
        categoryId: 'recurring',
        updatedAt: '2026-12-06T09:00:00.000Z',
      });
    }
    expect(await repos.cards.get(other.id)).toEqual(other);

    // Undo: the category and its cards come back as they were.
    await repos.categories.restore(garden, moved);
    expect(await repos.categories.get(garden.id)).toEqual(garden);
    expect(await repos.cards.get(mine[0]?.id ?? '')).toEqual(mine[0]);
  });

  it('will not move cards to a missing category or delete a built-in one', async () => {
    const garden = custom();
    await repos.categories.save(garden);
    const kept = card({ categoryId: garden.id });
    await repos.cards.save(kept);
    await expect(
      repos.categories.deleteMovingCards(garden.id, 'nope', '2026-12-06T09:00:00.000Z'),
    ).rejects.toMatchObject({ code: 'unknownCategory' });
    await expect(
      repos.categories.deleteMovingCards('daily', 'oneTime', '2026-12-06T09:00:00.000Z'),
    ).rejects.toMatchObject({ code: 'builtInCategory' });
    expect(await repos.cards.get(kept.id)).toEqual(kept);
    expect(await repos.categories.get(garden.id)).toEqual(garden);
  });
});

describe('cards', () => {
  it('creates, reads, updates and deletes', async () => {
    const c = card();
    await repos.cards.save(c);
    expect(await repos.cards.get(c.id)).toEqual(c);
    await repos.cards.save({ ...c, title: 'Renamed' });
    expect((await repos.cards.get(c.id))?.title).toBe('Renamed');
    expect(await repos.cards.list()).toHaveLength(1);
    await repos.cards.delete(c.id);
    expect(await repos.cards.get(c.id)).toBeUndefined();
  });

  it('keeps drafts without a title', async () => {
    const draft = createCard({ categoryId: 'idea' }, ctx);
    await repos.cards.save(draft);
    expect((await repos.cards.get(draft.id))?.status).toBe('draft');
  });

  it('finds cards by status, tab, due date and project', async () => {
    const project = card({ categoryId: 'project' });
    const cards = [
      card({ tabId: 'today', dueDate: d('2026-12-03') }),
      card({ tabId: 'nextWeek', status: 'done', doneAt: '2026-12-01T00:00:00Z' }),
      card({ projectId: project.id }),
      project,
    ];
    await repos.cards.saveMany(cards);
    expect(await repos.cards.withStatus('done')).toEqual([cards[1]]);
    expect(await repos.cards.inTab('today')).toEqual([cards[0]]);
    expect(await repos.cards.dueOn(d('2026-12-03'))).toEqual([cards[0]]);
    expect(await repos.cards.inProject(project.id)).toEqual([cards[2]]);
  });

  it('refuses invalid cards and unknown categories', async () => {
    await expect(repos.cards.save(card({ dueDate: 'soon' as never }))).rejects.toThrow(
      InvalidRecordError,
    );
    await expect(repos.cards.save(card({ categoryId: 'nope' }))).rejects.toThrow(IntegrityError);
  });

  it('saves many cards all or nothing', async () => {
    const good = card();
    await expect(repos.cards.saveMany([good, card({ categoryId: 'nope' })])).rejects.toMatchObject({
      code: 'unknownCategory',
      id: 'nope',
    });
    expect(await repos.cards.get(good.id)).toBeUndefined();
  });

  it('saves some cards and deletes others in one go, all or nothing (D-117)', async () => {
    const project = card({ categoryId: 'project' });
    const old = card({ projectId: project.id });
    await repos.cards.saveMany([project, old]);
    await repos.completions.save(
      createCompletion({ cardId: old.id, date: d('2026-12-01'), outcome: 'skipped' }, ctx),
    );
    const fresh = card({ projectId: project.id });
    await repos.cards.change([{ ...project, title: 'Renamed' }, fresh], [old.id]);
    expect((await repos.cards.get(project.id))?.title).toBe('Renamed');
    expect(await repos.cards.inProject(project.id)).toEqual([fresh]);
    expect(await repos.completions.forCard(old.id)).toEqual([]);

    await expect(
      repos.cards.change([card({ categoryId: 'nope' })], [fresh.id]),
    ).rejects.toMatchObject({ code: 'unknownCategory' });
    expect(await repos.cards.get(fresh.id)).toEqual(fresh);
  });

  it('deleting a card removes its completions and its links', async () => {
    const daily = card({ categoryId: 'daily' });
    const other = card({ categoryId: 'daily' });
    await repos.cards.saveMany([daily, other]);
    await repos.completions.saveMany([
      createCompletion({ cardId: daily.id, date: d('2026-12-01'), outcome: 'completed' }, ctx),
      createCompletion({ cardId: other.id, date: d('2026-12-01'), outcome: 'skipped' }, ctx),
    ]);
    const routine = createRoutine({ name: 'Morning', cardIds: [daily.id, other.id] }, ctx);
    await repos.routines.save(routine);
    const zone = createZone({ name: 'Kitchen' }, ctx);
    const task = { ...zoneTask('Wipe', 'daily', ctx), cardId: daily.id };
    await repos.zones.save({ ...zone, tasks: [task] });

    await repos.cards.delete(daily.id);

    expect(await repos.completions.forCard(daily.id)).toEqual([]);
    expect(await repos.completions.forCard(other.id)).toHaveLength(1);
    expect((await repos.routines.get(routine.id))?.cardIds).toEqual([other.id]);
    expect((await repos.zones.get(zone.id))?.tasks[0]?.cardId).toBeNull();
  });
});

describe('completions', () => {
  it('finds records by card, date range and day', async () => {
    const c = card({ categoryId: 'daily' });
    const other = card({ categoryId: 'daily' });
    await repos.cards.saveMany([c, other]);
    const records = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'].map((date) =>
      createCompletion({ cardId: c.id, date: d(date), outcome: 'completed' }, ctx),
    );
    const otherRecord = createCompletion(
      { cardId: other.id, date: d('2026-12-01'), outcome: 'skipped' },
      ctx,
    );
    await repos.completions.saveMany([...records.reverse(), otherRecord]);
    records.reverse();

    expect(await repos.completions.forCard(c.id)).toEqual(records);
    expect(await repos.completions.forCard(c.id, d('2026-12-01'), d('2026-12-02'))).toEqual(
      records.slice(1, 3),
    );
    expect(await repos.completions.forCard(c.id, d('2026-12-02'))).toEqual(records.slice(2));
    expect(await repos.completions.forCardOn(c.id, d('2026-12-01'))).toEqual([records[1]]);
    expect(await repos.completions.onDate(d('2026-12-01'))).toHaveLength(2);
    expect(
      (await repos.completions.between(d('2026-12-01'), d('2026-12-02'))).map((r) => r.date).sort(),
    ).toEqual(['2026-12-01', '2026-12-01', '2026-12-02']);
    expect(await repos.completions.get(otherRecord.id)).toEqual(otherRecord);

    await repos.completions.delete(otherRecord.id);
    expect(await repos.completions.onDate(d('2026-12-01'))).toEqual([records[1]]);
  });

  it('refuses invalid records and records for unknown cards', async () => {
    const c = card();
    await repos.cards.save(c);
    const record = createCompletion(
      { cardId: c.id, date: d('2026-12-03'), outcome: 'completed' },
      ctx,
    );
    await repos.completions.save(record);
    await expect(repos.completions.save({ ...record, outcome: 'maybe' as never })).rejects.toThrow(
      InvalidRecordError,
    );
    await expect(repos.completions.save({ ...record, cardId: 'ghost' })).rejects.toMatchObject({
      code: 'unknownCard',
      id: 'ghost',
    });
  });
});

describe('routines', () => {
  it('keeps the cards’ routineId in step with the routine', async () => {
    const [a, b, c] = [
      card({ categoryId: 'daily' }),
      card({ categoryId: 'daily' }),
      card({ categoryId: 'daily' }),
    ];
    await repos.cards.saveMany([a, b, c]);
    const routine = createRoutine({ name: 'Morning', cardIds: [a.id, b.id] }, ctx);
    await repos.routines.save(routine);
    const routineIds = async () =>
      (await repos.cards.list()).map((x) => [x.id, x.routineId] as const).sort();

    expect(await routineIds()).toEqual(
      [
        [a.id, routine.id],
        [b.id, routine.id],
        [c.id, null],
      ].sort(),
    );
    expect(await repos.routines.list()).toEqual([routine]);

    await repos.routines.save({ ...routine, cardIds: [b.id, c.id] });
    expect(await routineIds()).toEqual(
      [
        [a.id, null],
        [b.id, routine.id],
        [c.id, routine.id],
      ].sort(),
    );

    await repos.routines.delete(routine.id);
    expect(await repos.routines.get(routine.id)).toBeUndefined();
    expect((await repos.cards.list()).every((x) => x.routineId === null)).toBe(true);
  });

  it('saves a card with the routines it joined and left in one go', async () => {
    const [a, b] = [card({ categoryId: 'daily' }), card({ categoryId: 'daily' })];
    await repos.cards.saveMany([a, b]);
    const morning = createRoutine({ name: 'Morning', cardIds: [a.id] }, ctx);
    const evening = createRoutine({ name: 'Evening', cardIds: [b.id] }, ctx);
    await repos.routines.save(morning);
    await repos.routines.save(evening);

    // b moves from Evening (now empty, removed) to Morning, with a new title.
    const moved = { ...b, title: 'Moved', routineId: morning.id };
    await repos.routines.saveCardIn(moved, {
      save: [{ ...morning, cardIds: [a.id, b.id] }],
      remove: [evening],
    });
    expect(await repos.cards.get(b.id)).toMatchObject({ title: 'Moved', routineId: morning.id });
    expect((await repos.routines.list()).map((r) => [r.name, r.cardIds])).toEqual([
      ['Morning', [a.id, b.id]],
    ]);
  });

  it('saves nothing when part of a card’s routine change fails', async () => {
    const a = card({ categoryId: 'daily' });
    await repos.cards.save(a);
    const ghosts = createRoutine({ name: 'Ghosts', cardIds: [a.id, 'ghost'] }, ctx);
    await expect(
      repos.routines.saveCardIn({ ...a, title: 'Changed' }, { save: [ghosts], remove: [] }),
    ).rejects.toMatchObject({ code: 'unknownCard' });
    expect((await repos.cards.get(a.id))?.title).toBe('A card');
    await expect(
      repos.routines.saveCardIn({ ...a, categoryId: 'nope' }, { save: [], remove: [] }),
    ).rejects.toMatchObject({ code: 'unknownCategory' });
  });

  it('refuses unknown cards and invalid routines', async () => {
    await expect(
      repos.routines.save(createRoutine({ name: 'Ghosts', cardIds: ['ghost'] }, ctx)),
    ).rejects.toMatchObject({ code: 'unknownCard' });
    await expect(repos.routines.save(createRoutine({ name: ' ' }, ctx))).rejects.toThrow(
      InvalidRecordError,
    );
  });
});

describe('zones', () => {
  it('creates, lists, updates and deletes', async () => {
    const zone = createZone({ name: 'Bathroom' }, ctx);
    await repos.zones.save(zone);
    await repos.zones.save({ ...zone, color: '#ffccaa' });
    expect(await repos.zones.list()).toEqual([{ ...zone, color: '#ffccaa' }]);
    await expect(repos.zones.save({ ...zone, name: '' })).rejects.toThrow(InvalidRecordError);
    await repos.zones.delete(zone.id);
    expect(await repos.zones.get(zone.id)).toBeUndefined();
  });
});

describe('meta', () => {
  it('stores the last opened day', async () => {
    expect(await repos.meta.lastOpened()).toBeNull();
    await repos.meta.setLastOpened(d('2026-12-03'));
    expect(await repos.meta.lastOpened()).toBe('2026-12-03');
  });

  it('saves moved cards, routines and today’s table together, or nothing (D-182)', async () => {
    const daily = card({ categoryId: 'daily' });
    await repos.cards.save(daily);
    const routine = createRoutine({ name: 'Up', cardIds: [daily.id] }, ctx);
    await repos.routines.save(routine);
    const table = {
      date: d('2026-12-03'),
      gaps: [],
      done: [],
      skipped: [],
      finished: {},
      placed: { x: { part: 'morning' as const, place: 1 } },
    };
    await repos.meta.arrangeToday(
      [{ ...daily, dayPart: 'evening', dayPlace: 1 }],
      [{ ...routine, dayPart: 'morning', dayPlace: 2 }],
      table,
    );
    expect(await repos.cards.get(daily.id)).toMatchObject({ dayPart: 'evening', dayPlace: 1 });
    expect(await repos.routines.get(routine.id)).toMatchObject({
      dayPart: 'morning',
      dayPlace: 2,
      cardIds: [daily.id],
    });
    expect(await repos.meta.todayTable()).toEqual(table);

    const unknown = card();
    await expect(
      repos.meta.arrangeToday([{ ...unknown, dayPart: 'evening', dayPlace: 1 }], [], {
        ...table,
        placed: {},
      }),
    ).rejects.toBeInstanceOf(IntegrityError);
    expect(await repos.meta.todayTable()).toEqual(table);
    await expect(
      repos.meta.arrangeToday([{ ...daily, dayPart: null, dayPlace: 3 }], [], table),
    ).rejects.toBeInstanceOf(InvalidRecordError);
  });

  it('stores the Today table', async () => {
    expect(await repos.meta.todayTable()).toBeNull();
    const table = {
      date: d('2026-12-03'),
      gaps: ['a'],
      done: ['a', 'b'],
      skipped: ['c'],
      finished: {},
      placed: { b: { part: 'evening' as const, place: 1 } },
    };
    await repos.meta.setTodayTable(table);
    expect(await repos.meta.todayTable()).toEqual(table);
  });

  it('stores the day catch-up was last finished', async () => {
    expect(await repos.meta.catchUpFrom()).toBeNull();
    await repos.meta.setCatchUpFrom(d('2026-12-03'));
    expect(await repos.meta.catchUpFrom()).toBe('2026-12-03');
  });

  it('stores the last finished weekly review and the day it was put off', async () => {
    expect(await repos.meta.reviewDoneOn()).toBeNull();
    expect(await repos.meta.reviewSnoozedOn()).toBeNull();
    await repos.meta.setReviewDoneOn(d('2026-12-06'));
    await repos.meta.setReviewSnoozedOn(d('2026-12-07'));
    expect(await repos.meta.reviewDoneOn()).toBe('2026-12-06');
    expect(await repos.meta.reviewSnoozedOn()).toBe('2026-12-07');
    await repos.meta.setReviewSnoozedOn(null);
    expect(await repos.meta.reviewSnoozedOn()).toBeNull();
  });

  it('stores the cards moved during the weekly review', async () => {
    expect(await repos.meta.reviewMoves()).toBeNull();
    const moves = { reviewDate: d('2026-12-06'), cardIds: ['a', 'b'] };
    await repos.meta.setReviewMoves(moves);
    expect(await repos.meta.reviewMoves()).toEqual(moves);
    await repos.meta.setReviewMoves(null);
    expect(await repos.meta.reviewMoves()).toBeNull();
  });
});
