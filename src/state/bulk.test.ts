/**
 * Bulk actions on the Cards page (part 7.2b, D-135) against a real schema in memory: each
 * action changes the database and the store, and one Undo brings everything back.
 */
import { describe, expect, it } from 'vitest';
import {
  createCard,
  createRoutine,
  localDate,
  type Card,
  type RecurrenceRule,
  type Routine,
} from '@domain/model';
import { testStore } from '../test/store';

// Thursday, Dec 3 2026 (testStore's clock).
const saturdays: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [6],
  start: localDate('2026-11-07'),
  end: { type: 'never' },
};
const monthly: RecurrenceRule = {
  freq: 'monthly',
  interval: 1,
  monthly: { by: 'dayOfMonth', day: 15 },
  start: localDate('2026-12-15'),
  end: { type: 'never' },
};

type Ctx = Awaited<ReturnType<typeof testStore>>['ctx'];

/** Saves the cards (and routines) the test builds, then loads the store. */
async function start(build: (ctx: Ctx) => { cards: Card[]; routines?: Routine[] }) {
  const { store, repos, ctx } = await testStore({ firstRunDone: true });
  const { cards, routines = [] } = build(ctx);
  await repos.cards.saveMany(cards);
  for (const routine of routines) await repos.routines.save(routine);
  await store.getState().load();
  return { store, repos, ids: cards.map((c) => c.id) };
}

const make = (ctx: Ctx, cards: Partial<Card>[]) =>
  cards.map((c, i) =>
    createCard({ categoryId: 'oneTime', title: `Card ${String(i)}`, status: 'active', ...c }, ctx),
  );

/** The one project card among the cards. */
function projectIn(cards: readonly Card[]): Card {
  const project = cards.find((c) => c.categoryId === 'project');
  if (!project) throw new Error('no project');
  return project;
}

const setup = (...cards: Partial<Card>[]) => start((ctx) => ({ cards: make(ctx, cards) }));

describe('bulk Move', () => {
  it('files the movable cards, leaves repeating ones, and Undo puts them all back', async () => {
    const { store, repos, ids } = await setup(
      { tabId: 'someday' },
      { categoryId: 'idea', status: 'done', doneAt: '2026-12-01T10:00:00Z', tabId: 'someday' },
      { categoryId: 'daily', filedOn: localDate('2026-12-01') },
      { categoryId: 'recurring', recurrence: saturdays, dueDate: localDate('2026-12-05') },
    );
    const [oneTime, idea, daily, recurring] = ids as [string, string, string, string];
    const change = await store.getState().bulkMove(ids, { tabId: 'fall' });
    expect(change.changed).toEqual([oneTime, idea]);
    expect(change.left).toEqual([
      { id: daily, reason: 'repeating' },
      { id: recurring, reason: 'repeating' },
    ]);
    expect(await repos.cards.get(oneTime)).toMatchObject({ tabId: 'fall' });
    expect(await repos.cards.get(idea)).toMatchObject({ tabId: 'fall', status: 'active' });
    expect(store.getState().cards.find((c) => c.id === idea)?.status).toBe('active');

    await store.getState().undoBulk(change);
    expect(await repos.cards.get(oneTime)).toMatchObject({ tabId: 'someday' });
    expect(await repos.cards.get(idea)).toMatchObject({ tabId: 'someday', status: 'done' });
    expect(store.getState().cards.find((c) => c.id === idea)?.status).toBe('done');
  });

  it('a done subtask card moved back in the box unticks its line on the project', async () => {
    const { store, repos } = await start((ctx) => {
      const project = createCard(
        {
          categoryId: 'project',
          title: 'Garage',
          status: 'active',
          tabId: 'someday',
          details: [
            { id: 'l1', type: 'checklist', text: 'Sweep', checked: true, subtaskCardId: 'sub' },
          ],
        },
        ctx,
      );
      const sub: Card = {
        ...createCard(
          {
            categoryId: 'oneTime',
            title: 'Sweep',
            status: 'done',
            doneAt: '2026-12-01T10:00:00Z',
            projectId: project.id,
          },
          ctx,
        ),
        id: 'sub',
      };
      return { cards: [project, sub] };
    });
    const project = projectIn(store.getState().cards);
    const change = await store.getState().bulkMove(['sub'], { tabId: 'sat' });
    expect(await repos.cards.get('sub')).toMatchObject({ status: 'active', dueDate: '2026-12-05' });
    const line = (await repos.cards.get(project.id))?.details[0];
    expect(line).toMatchObject({ checked: false });
    await store.getState().undoBulk(change);
    expect((await repos.cards.get(project.id))?.details[0]).toMatchObject({ checked: true });
    expect(await repos.cards.get('sub')).toMatchObject({ status: 'done' });
  });
});

describe('bulk Archive and Restore', () => {
  it('archives the cards, then restores them where their type goes', async () => {
    const { store, repos, ids } = await setup(
      { tabId: 'fall' },
      { categoryId: 'recurring', recurrence: saturdays, dueDate: localDate('2026-12-05') },
    );
    const [oneTime, recurring] = ids as [string, string];
    const archived = await store.getState().bulkArchive(ids);
    expect(archived.changed).toEqual(ids);
    expect(await repos.cards.get(recurring)).toMatchObject({ status: 'archived', dueDate: null });

    const again = await store.getState().bulkArchive([oneTime]);
    expect(again.left).toEqual([{ id: oneTime, reason: 'unchanged' }]);

    const restored = await store.getState().bulkRestore(ids);
    expect(restored.changed).toEqual(ids);
    expect(await repos.cards.get(oneTime)).toMatchObject({ status: 'active', tabId: 'someday' });
    expect(await repos.cards.get(recurring)).toMatchObject({
      status: 'active',
      dueDate: '2026-12-05',
    });
    await store.getState().undoBulk(restored);
    expect(await repos.cards.get(oneTime)).toMatchObject({ status: 'archived' });
  });
});

describe('bulk Change type', () => {
  it('makes cards recurring with a rule each, keeping one card’s own schedule', async () => {
    const { store, repos, ids } = await setup(
      { tabId: 'someday' },
      { categoryId: 'recurring', recurrence: saturdays, dueDate: localDate('2026-12-05') },
      { categoryId: 'recurring', recurrence: saturdays, dueDate: localDate('2026-12-05') },
    );
    const [oneTime, keep, replace] = ids as [string, string, string];
    const change = await store.getState().bulkRetype(ids, 'recurring', {
      [oneTime]: monthly,
      [keep]: null,
      [replace]: monthly,
    });
    expect(change.changed).toEqual([oneTime, replace]);
    expect(change.left).toEqual([{ id: keep, reason: 'unchanged' }]);
    expect(await repos.cards.get(oneTime)).toMatchObject({
      categoryId: 'recurring',
      recurrence: monthly,
      dueDate: '2026-12-15',
    });
    expect(await repos.cards.get(keep)).toMatchObject({ recurrence: saturdays });
    expect(await repos.cards.get(replace)).toMatchObject({ dueDate: '2026-12-15' });
    await store.getState().undoBulk(change);
    expect(await repos.cards.get(oneTime)).toMatchObject({
      categoryId: 'oneTime',
      tabId: 'someday',
    });
    expect(await repos.cards.get(replace)).toMatchObject({ recurrence: saturdays });
  });

  it('daily cards leave their routine; Undo brings the routine back', async () => {
    let routine: Routine | undefined;
    const { store, repos, ids } = await start((ctx) => {
      const cards = make(ctx, [
        { categoryId: 'daily', filedOn: localDate('2026-12-01') },
        { categoryId: 'daily', filedOn: localDate('2026-12-01') },
      ]);
      routine = createRoutine({ name: 'Morning', cardIds: cards.map((c) => c.id) }, ctx);
      const id = routine.id;
      return { cards: cards.map((c) => ({ ...c, routineId: id })), routines: [routine] };
    });
    if (!routine) throw new Error('no routine');
    const [first = ''] = ids;

    const change = await store.getState().bulkRetype(ids, 'oneTime');
    expect(change.changed).toEqual(ids);
    expect(store.getState().routines).toEqual([]);
    expect(await repos.routines.list()).toEqual([]);
    expect(await repos.cards.get(first)).toMatchObject({
      categoryId: 'oneTime',
      routineId: null,
      tabId: 'someday',
    });

    await store.getState().undoBulk(change);
    expect(store.getState().routines.map((r) => r.cardIds)).toEqual([ids]);
    expect((await repos.routines.list()).map((r) => r.cardIds)).toEqual([ids]);
    expect(await repos.cards.get(first)).toMatchObject({ routineId: routine.id });
  });

  it('a card made a project gets subtask cards for its lines, and Undo removes them', async () => {
    const { store, repos, ids } = await setup({
      categoryId: 'idea',
      tabId: 'someday',
      details: [{ id: 'l1', type: 'checklist', text: 'Plan', checked: false, subtaskCardId: null }],
    });
    const change = await store.getState().bulkRetype(ids, 'project');
    expect(change.cardsCreated).toHaveLength(1);
    expect(store.getState().cards).toHaveLength(2);
    await store.getState().undoBulk(change);
    expect(store.getState().cards).toHaveLength(1);
    expect(await repos.cards.list()).toHaveLength(1);
  });
});

describe('bulk Delete', () => {
  it('deletes the cards with their records, and restores them all', async () => {
    const { store, repos, ids } = await setup({ tabId: 'someday' }, { categoryId: 'idea' });
    const deleted = await store.getState().deleteAll(ids);
    expect(deleted).toHaveLength(2);
    expect(store.getState().cards).toEqual([]);
    await store.getState().restoreAll(deleted);
    expect((await repos.cards.list()).map((c) => c.id).sort()).toEqual([...ids].sort());
  });

  it('a project and one of its subtask cards selected together come back as they were', async () => {
    const { store, repos } = await start((ctx) => {
      const project = createCard(
        {
          categoryId: 'project',
          title: 'Garage',
          status: 'active',
          tabId: 'someday',
          details: [
            { id: 'l1', type: 'checklist', text: 'Sweep', checked: false, subtaskCardId: 'sub' },
            { id: 'l2', type: 'checklist', text: 'Paint', checked: false, subtaskCardId: 'sub2' },
          ],
        },
        ctx,
      );
      const sub = (id: string, title: string): Card => ({
        ...createCard(
          { categoryId: 'oneTime', title, status: 'active', projectId: project.id },
          ctx,
        ),
        id,
      });
      return { cards: [project, sub('sub', 'Sweep'), sub('sub2', 'Paint')] };
    });
    const project = projectIn(store.getState().cards);

    const deleted = await store.getState().deleteAll(['sub', project.id]);
    expect(await repos.cards.list()).toEqual([]);
    await store.getState().restoreAll(deleted);
    expect((await repos.cards.list()).map((c) => c.id).sort()).toEqual(
      [project.id, 'sub', 'sub2'].sort(),
    );
    const lines = (await repos.cards.get(project.id))?.details.map((b) => b.id);
    expect(lines).toEqual(['l1', 'l2']);
  });
});

describe('pausing (part 7.2c)', () => {
  it('bulk Move pauses the repeating cards it is told to, and Undo unpauses them', async () => {
    const { store, repos, ids } = await setup(
      { categoryId: 'daily', filedOn: localDate('2026-12-01') },
      { categoryId: 'recurring', recurrence: saturdays, dueDate: localDate('2026-12-05') },
    );
    const [daily = '', recurring = ''] = ids;
    const change = await store.getState().bulkMove(ids, { tabId: 'someday' }, new Set([daily]));
    expect(change.changed).toEqual([daily]);
    expect(change.left).toEqual([{ id: recurring, reason: 'repeating' }]);
    expect(await repos.cards.get(daily)).toMatchObject({
      tabId: 'someday',
      pauses: [{ from: '2026-12-03', until: null }],
    });
    await store.getState().undoBulk(change);
    expect(await repos.cards.get(daily)).toMatchObject({ tabId: null, pauses: [] });
  });

  it('a paused card moved from its folder stays paused till the new day', async () => {
    const { store, repos, ids } = await setup({
      categoryId: 'recurring',
      recurrence: saturdays,
      tabId: 'someday',
      pauses: [{ from: localDate('2026-11-20'), until: null }],
    });
    const [id = ''] = ids;
    await store.getState().moveInBox(id, { date: localDate('2026-12-16') });
    expect(await repos.cards.get(id)).toMatchObject({
      dueDate: '2026-12-16',
      tabId: null,
      pauses: [{ from: '2026-11-20', until: '2026-12-16' }],
    });
  });

  it('Resume now puts a paused card back on its schedule, with Undo', async () => {
    const { store, repos, ids } = await setup(
      {
        categoryId: 'recurring',
        recurrence: saturdays,
        tabId: 'someday',
        pauses: [{ from: localDate('2026-11-20'), until: null }],
      },
      { tabId: 'someday' },
    );
    const [id = '', other = ''] = ids;
    const change = await store.getState().resumeCard(id);
    expect(await repos.cards.get(id)).toMatchObject({
      dueDate: '2026-12-05',
      tabId: null,
      pauses: [{ from: '2026-11-20', until: '2026-12-03' }],
    });
    expect(await store.getState().resumeCard(other)).toBeNull();
    if (!change) throw new Error('no change');
    await store.getState().undoMoveInBox(change);
    expect(await repos.cards.get(id)).toMatchObject({ tabId: 'someday' });
  });
});

describe('color and metrics (part 7.2d, D-141)', () => {
  it('bulk Color gives the cards their own color, or their type’s again; Undo', async () => {
    const { store, repos, ids } = await start((ctx) => ({
      cards: make(ctx, [{}, { color: '#cdeee2' }, { color: '#f9d5df' }]),
    }));
    const change = await store.getState().bulkColor(ids, '#cdeee2');
    expect(change.changed).toEqual([ids[0], ids[2]]);
    expect(change.left).toEqual([{ id: ids[1], reason: 'unchanged' }]);
    expect((await repos.cards.list()).map((c) => c.color)).toEqual([
      '#cdeee2',
      '#cdeee2',
      '#cdeee2',
    ]);
    await store.getState().undoBulk(change);
    expect(store.getState().cards.map((c) => c.color)).toEqual([null, '#cdeee2', '#f9d5df']);

    await store.getState().bulkColor(ids, null);
    expect((await repos.cards.list()).every((c) => c.color === null)).toBe(true);
  });

  it('bulk Metrics turns metrics on or off, or back to Settings; ideas have none; Undo', async () => {
    const { store, repos, ids } = await start((ctx) => ({
      cards: make(ctx, [
        { categoryId: 'daily' },
        { categoryId: 'idea', tabId: 'someday' },
        { metrics: { enabled: false, display: 'percent' } },
      ]),
    }));
    const off = await store.getState().bulkMetrics(ids, 'off');
    expect(off.changed).toEqual([ids[0]]);
    expect(off.left).toEqual([
      { id: ids[1], reason: 'noMetrics' },
      { id: ids[2], reason: 'unchanged' },
    ]);
    expect((await repos.cards.get(ids[0] ?? ''))?.metrics).toEqual({ enabled: false });

    const settings = await store.getState().bulkMetrics(ids, 'settings');
    expect(settings.changed).toEqual([ids[0], ids[2]]);
    expect((await repos.cards.get(ids[0] ?? ''))?.metrics).toBeNull();
    expect((await repos.cards.get(ids[2] ?? ''))?.metrics).toEqual({ display: 'percent' });
    await store.getState().undoBulk(settings);
    expect((await repos.cards.get(ids[2] ?? ''))?.metrics).toEqual({
      enabled: false,
      display: 'percent',
    });
  });
});
