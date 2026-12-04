import { describe, expect, it } from 'vitest';
import { createCard, createRoutine, type Card, type CardInput, type Routine } from '../model';
import {
  addItemToRoutine,
  fileNewCardInRoutine,
  moveItem,
  moveToRoutine,
  renameRoutine,
  routineNamed,
  saveCardEditsInRoutine,
} from './routines';
import { d, SETTINGS, testCtx } from './testkit';

const ctx = testCtx('2026-12-03T12:00:00Z');
const today = d('2026-12-03');
const NOW = '2026-12-03T12:00:00.000Z';

function draft(input: Partial<CardInput> = {}): Card {
  return createCard({ categoryId: 'daily', title: 'Stretch', ...input }, ctx);
}

function routine(name: string, cardIds: string[] = [], id = `routine-${name}`): Routine {
  return {
    ...createRoutine({ name, cardIds }, testCtx('2026-12-01T08:00:00Z')),
    id,
  };
}

const morning = routine('Morning', ['a', 'b']);
const evening = routine('Evening', ['c']);

describe('routineNamed', () => {
  it('finds a routine by name, ignoring case and spaces around it', () => {
    expect(routineNamed([morning, evening], '  evening ')).toBe(evening);
    expect(routineNamed([morning, evening], 'Noon')).toBeUndefined();
  });
});

describe('moveToRoutine', () => {
  it('adds the card to the end of an existing routine', () => {
    const card = { ...draft(), id: 'x' };
    const move = moveToRoutine(card, { routineId: morning.id }, [morning, evening], ctx);
    expect(move.card.routineId).toBe(morning.id);
    expect(move.routine).toMatchObject({
      id: morning.id,
      cardIds: ['a', 'b', 'x'],
      updatedAt: NOW,
    });
    expect(move.save).toEqual([move.routine]);
    expect(move.remove).toEqual([]);
    expect(move.left).toBeNull();
  });

  it('starts a new routine with the card in it', () => {
    const card = { ...draft(), id: 'x' };
    const move = moveToRoutine(card, { newName: ' Noon ' }, [morning], ctx);
    expect(move.routine).toMatchObject({ name: 'Noon', cardIds: ['x'], createdAt: NOW });
    expect(move.card.routineId).toBe(move.routine?.id);
    expect(move.save).toEqual([move.routine]);
  });

  it('joins the routine of that name instead of making a second one', () => {
    const card = { ...draft(), id: 'x' };
    const move = moveToRoutine(card, { newName: 'morning' }, [morning], ctx);
    expect(move.routine).toMatchObject({ id: morning.id, cardIds: ['a', 'b', 'x'] });
  });

  it('moves a card from one routine to another', () => {
    const card = { ...draft(), id: 'a', routineId: morning.id };
    const move = moveToRoutine(card, { routineId: evening.id }, [morning, evening], ctx);
    expect(move.card.routineId).toBe(evening.id);
    expect(move.left).toMatchObject({ id: morning.id, cardIds: ['b'] });
    expect(move.routine).toMatchObject({ id: evening.id, cardIds: ['c', 'a'] });
    expect(move.save.map((r) => r.id)).toEqual([morning.id, evening.id]);
    expect(move.remove).toEqual([]);
  });

  it('takes a card out of its routine', () => {
    const card = { ...draft(), id: 'a', routineId: morning.id };
    const move = moveToRoutine(card, null, [morning, evening], ctx);
    expect(move.card.routineId).toBeNull();
    expect(move.routine).toBeNull();
    expect(move.left).toMatchObject({ cardIds: ['b'] });
    expect(move.save).toEqual([move.left]);
  });

  it('removes a routine once its last card leaves', () => {
    const card = { ...draft(), id: 'c', routineId: evening.id };
    const move = moveToRoutine(card, { routineId: morning.id }, [morning, evening], ctx);
    expect(move.remove).toEqual([evening]);
    expect(move.save.map((r) => r.id)).toEqual([morning.id]);
    expect(moveToRoutine(card, null, [evening], ctx).remove).toEqual([evening]);
  });

  it('changes nothing when the card stays where it is', () => {
    const card = { ...draft(), id: 'a', routineId: morning.id };
    const move = moveToRoutine(card, { routineId: morning.id }, [morning], ctx);
    expect(move).toEqual({ card, routine: morning, left: null, save: [], remove: [] });
    const loose = { ...draft(), id: 'x' };
    expect(moveToRoutine(loose, null, [morning], ctx)).toEqual({
      card: loose,
      routine: null,
      left: null,
      save: [],
      remove: [],
    });
  });

  it('refuses a routine that isn’t there', () => {
    const card = { ...draft(), id: 'x' };
    expect(() => moveToRoutine(card, { routineId: 'gone' }, [morning], ctx)).toThrow(/gone/);
  });

  it('copes with a card whose routine is missing (left behind by an old delete)', () => {
    const card = { ...draft(), id: 'x', routineId: 'gone' };
    const move = moveToRoutine(card, { routineId: morning.id }, [morning], ctx);
    expect(move.left).toBeNull();
    expect(move.routine?.cardIds).toEqual(['a', 'b', 'x']);
  });
});

describe('fileNewCardInRoutine', () => {
  it('files the card as a daily card and adds it to the routine', () => {
    const result = fileNewCardInRoutine(
      draft({ title: ' Stretch ' }),
      'daily',
      { routineId: morning.id },
      [morning],
      today,
      SETTINGS,
      ctx,
    );
    expect(result).toMatchObject({
      ok: true,
      card: { status: 'active', title: 'Stretch', filedOn: today, routineId: morning.id },
      move: { routine: { cardIds: ['a', 'b', expect.any(String)] } },
    });
  });

  it('needs a title, and changes no routine without one', () => {
    const result = fileNewCardInRoutine(
      draft({ title: ' ' }),
      'daily',
      { routineId: morning.id },
      [morning],
      today,
      SETTINGS,
      ctx,
    );
    expect(result).toEqual({
      ok: false,
      problems: [expect.objectContaining({ code: 'titleRequired' })],
    });
  });

  it('needs a name for a new routine', () => {
    const result = fileNewCardInRoutine(
      draft(),
      'daily',
      { newName: '  ' },
      [],
      today,
      SETTINGS,
      ctx,
    );
    expect(result).toEqual({
      ok: false,
      problems: [expect.objectContaining({ code: 'routineNameRequired' })],
    });
  });

  it('reports a missing title before a missing routine name', () => {
    const result = fileNewCardInRoutine(
      draft({ title: '' }),
      'daily',
      { newName: '' },
      [],
      today,
      SETTINGS,
      ctx,
    );
    expect(result.ok || result.problems.map((p) => p.code)).toEqual([
      'titleRequired',
      'routineNameRequired',
    ]);
  });

  it('clears leftovers from other types', () => {
    const result = fileNewCardInRoutine(
      draft({ dueDate: d('2026-12-20'), tabId: 'mon' }),
      'daily',
      { newName: 'Morning' },
      [],
      today,
      SETTINGS,
      ctx,
    );
    expect(result).toMatchObject({ ok: true, card: { dueDate: null, tabId: null } });
  });

  it('only takes daily cards', () => {
    expect(() =>
      fileNewCardInRoutine(draft(), 'oneTime', { newName: 'X' }, [], today, SETTINGS, ctx),
    ).toThrow(/daily/);
  });
});

describe('saveCardEditsInRoutine', () => {
  const finished = (overrides: Partial<Card> = {}): Card => ({
    ...draft(),
    id: 'a',
    status: 'active',
    filedOn: d('2026-12-01'),
    routineId: morning.id,
    ...overrides,
  });

  it('saves the edits and moves the card to another routine', () => {
    const before = finished();
    const result = saveCardEditsInRoutine(
      before,
      { ...before, title: 'Stretch well' },
      'daily',
      { routineId: evening.id },
      [morning, evening],
      today,
      SETTINGS,
      ctx,
    );
    expect(result).toMatchObject({
      ok: true,
      card: { title: 'Stretch well', routineId: evening.id, filedOn: d('2026-12-01') },
      move: { left: { cardIds: ['b'] }, routine: { cardIds: ['c', 'a'] } },
    });
  });

  it('keeps the card in its routine when none is chosen', () => {
    const before = finished();
    const result = saveCardEditsInRoutine(
      before,
      before,
      'daily',
      'keep',
      [morning],
      today,
      SETTINGS,
      ctx,
    );
    expect(result).toMatchObject({ ok: true, card: { routineId: morning.id }, move: { save: [] } });
  });

  it('keeps a card whose routine is gone out of routines', () => {
    const before = finished({ routineId: 'gone' });
    const result = saveCardEditsInRoutine(
      before,
      before,
      'daily',
      'keep',
      [morning],
      today,
      SETTINGS,
      ctx,
    );
    expect(result).toMatchObject({ ok: true, card: { routineId: null } });
  });

  it('takes the card out of its routine when it is no longer daily', () => {
    const before = finished();
    const result = saveCardEditsInRoutine(
      before,
      {
        ...before,
        categoryId: 'recurring',
        recurrence: { freq: 'daily', interval: 1, start: today, end: { type: 'never' } },
      },
      'recurring',
      'keep',
      [morning],
      today,
      SETTINGS,
      ctx,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.card.routineId).toBeNull();
      expect(result.move.left?.cardIds).toEqual(['b']);
    }
  });

  it('refuses to put a card that is not daily in a routine', () => {
    const before = finished({ routineId: null, categoryId: 'oneTime', tabId: 'mon' });
    expect(() =>
      saveCardEditsInRoutine(
        before,
        before,
        'oneTime',
        { routineId: morning.id },
        [morning],
        today,
        SETTINGS,
        ctx,
      ),
    ).toThrow(/daily/);
  });

  it('passes on what is missing', () => {
    const before = finished();
    const result = saveCardEditsInRoutine(
      before,
      { ...before, title: '' },
      'daily',
      null,
      [morning],
      today,
      SETTINGS,
      ctx,
    );
    expect(result).toMatchObject({ ok: false, problems: [{ code: 'titleRequired' }] });
  });

  it('needs a name for a new routine', () => {
    const before = finished();
    const result = saveCardEditsInRoutine(
      before,
      before,
      'daily',
      { newName: '' },
      [morning],
      today,
      SETTINGS,
      ctx,
    );
    expect(result).toMatchObject({ ok: false, problems: [{ code: 'routineNameRequired' }] });
  });
});

describe('renameRoutine', () => {
  it('renames, trimmed, and touches the routine', () => {
    expect(renameRoutine(morning, ' Early ', [morning, evening], ctx)).toEqual({
      ok: true,
      routine: { ...morning, name: 'Early', updatedAt: NOW },
    });
  });

  it('needs a name', () => {
    expect(renameRoutine(morning, '  ', [morning], ctx)).toMatchObject({
      ok: false,
      problem: 'routineNameRequired',
    });
  });

  it('refuses the name of another routine, but not a change of case of its own', () => {
    expect(renameRoutine(morning, 'evening', [morning, evening], ctx)).toMatchObject({
      ok: false,
      problem: 'routineNameTaken',
    });
    expect(renameRoutine(morning, 'MORNING', [morning, evening], ctx)).toMatchObject({
      ok: true,
      routine: { name: 'MORNING' },
    });
  });
});

describe('moveItem', () => {
  const three = routine('Three', ['a', 'b', 'c']);

  it('moves an item to a new place', () => {
    expect(moveItem(three, 'a', 2, ctx).cardIds).toEqual(['b', 'c', 'a']);
    expect(moveItem(three, 'c', 0, ctx).cardIds).toEqual(['c', 'a', 'b']);
    expect(moveItem(three, 'b', 1, ctx)).toBe(three);
    expect(moveItem(three, 'a', 1, ctx).updatedAt).toBe(NOW);
  });

  it('keeps the place inside the list', () => {
    expect(moveItem(three, 'b', -1, ctx).cardIds).toEqual(['b', 'a', 'c']);
    expect(moveItem(three, 'b', 9, ctx).cardIds).toEqual(['a', 'c', 'b']);
  });

  it('leaves the routine alone for a card not in it', () => {
    expect(moveItem(three, 'x', 0, ctx)).toBe(three);
  });
});

describe('addItemToRoutine', () => {
  it('writes a new daily card and adds it at the end of the routine', () => {
    const result = addItemToRoutine(' Floss ', morning, 'daily', [morning], today, SETTINGS, ctx);
    expect(result).toMatchObject({
      ok: true,
      card: {
        title: 'Floss',
        categoryId: 'daily',
        status: 'active',
        filedOn: today,
        routineId: morning.id,
      },
    });
    if (result.ok) expect(result.move.routine?.cardIds).toEqual(['a', 'b', result.card.id]);
  });

  it('needs a title', () => {
    expect(addItemToRoutine(' ', morning, 'daily', [morning], today, SETTINGS, ctx)).toMatchObject({
      ok: false,
      problems: [{ code: 'titleRequired' }],
    });
  });
});
