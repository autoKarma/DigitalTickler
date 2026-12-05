import { describe, expect, it } from 'vitest';
import { checklistItem, createCard, textBlock, type Card, type ChecklistItem } from '../model';
import {
  projectLines,
  scheduleSubtask,
  subtaskMenuTabs,
  subtaskId,
  subtaskPlace,
  subtaskTitle,
  syncSubtasks,
  followSubtask,
  withoutSubtask,
} from './subtasks';
import { d, SETTINGS, testCtx } from './testkit';

/** The value, or a failed test when it is missing. */
function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing');
  return value;
}

const ctx = testCtx('2026-12-03T12:00:00Z');
const today = d('2026-12-03');

function project(items: (string | [string, boolean])[], overrides: Partial<Card> = {}): Card {
  return createCard(
    {
      categoryId: 'project',
      title: 'Kitchen remodel',
      status: 'active',
      tabId: 'someday',
      details: [
        textBlock('Notes', ctx),
        ...items.map((x) =>
          typeof x === 'string' ? checklistItem(x, ctx) : checklistItem(x[0], ctx, x[1]),
        ),
      ],
      ...overrides,
    },
    ctx,
  );
}

const items = (card: Card) =>
  card.details.filter((b): b is ChecklistItem => b.type === 'checklist');

describe('subtaskTitle', () => {
  it('joins the project and the subtask, trimmed', () => {
    expect(subtaskTitle(' Kitchen remodel ', ' Pick tiles ')).toBe('Kitchen remodel: Pick tiles');
  });
});

describe('syncSubtasks (D-117)', () => {
  it('gives every filled line a one-time card with the project, and links it', () => {
    const p = project(['Pick tiles', ['Call plumber', true], '']);
    const { project: linked, save, remove } = syncSubtasks(p, 'project', [], today, ctx);
    expect(remove).toEqual([]);
    expect(save).toHaveLength(2);
    const [tiles, plumber] = save;
    expect(tiles).toMatchObject({
      id: subtaskId(must(items(p)[0])),
      categoryId: 'oneTime',
      title: 'Kitchen remodel: Pick tiles',
      projectId: p.id,
      status: 'active',
      tabId: null,
      dueDate: null,
      filedOn: today,
    });
    expect(plumber).toMatchObject({ title: 'Kitchen remodel: Call plumber', status: 'done' });
    expect(plumber?.doneAt).not.toBeNull();
    expect(items(linked).map((i) => i.subtaskCardId)).toEqual([tiles?.id, plumber?.id, null]);
  });

  it('keeps the subtask cards of a draft project as drafts', () => {
    const p = project(['Pick tiles'], { status: 'draft', tabId: null });
    const { save } = syncSubtasks(p, 'project', [], today, ctx);
    expect(save[0]).toMatchObject({ status: 'draft', filedOn: null });
  });

  it('finds a line’s card by the line even when the link is missing (an older copy)', () => {
    const p = project(['Pick tiles']);
    const first = syncSubtasks(p, 'project', [], today, ctx);
    // The editor still holds the copy without the link.
    const again = syncSubtasks(p, 'project', first.save, today, ctx);
    expect(again.save).toEqual([]);
    expect(again.remove).toEqual([]);
  });

  it('changes nothing when nothing changed', () => {
    const p = project(['Pick tiles']);
    const first = syncSubtasks(p, 'project', [], today, ctx);
    const again = syncSubtasks(first.project, 'project', first.save, today, ctx);
    expect(again.project).toBe(first.project);
    expect(again.save).toEqual([]);
  });

  it('renames the cards when a line or the project is renamed', () => {
    const p = project(['Pick tiles']);
    const first = syncSubtasks(p, 'project', [], today, ctx);
    const renamed: Card = {
      ...first.project,
      title: 'Bathroom',
      details: first.project.details.map((b) =>
        b.type === 'checklist' ? { ...b, text: 'Choose tiles' } : b,
      ),
    };
    const { save } = syncSubtasks(renamed, 'project', first.save, today, ctx);
    expect(save.map((c) => c.title)).toEqual(['Bathroom: Choose tiles']);
    expect(save[0]?.id).toBe(first.save[0]?.id);
  });

  it('keeps a scheduled card where it is filed when it is renamed', () => {
    const p = project(['Pick tiles']);
    const first = syncSubtasks(p, 'project', [], today, ctx);
    const scheduled = { ...must(first.save[0]), dueDate: d('2026-12-05'), tabId: 'sat' };
    const renamed = { ...first.project, title: 'Bathroom' };
    const { save } = syncSubtasks(renamed, 'project', [scheduled], today, ctx);
    expect(save[0]).toMatchObject({ dueDate: d('2026-12-05'), tabId: 'sat' });
  });

  it('marks a card done when its line is ticked, and re-opens it when unticked', () => {
    const p = project(['Pick tiles']);
    const first = syncSubtasks(p, 'project', [], today, ctx);
    const tick = (checked: boolean, card: Card) =>
      must(
        syncSubtasks(
          {
            ...first.project,
            details: first.project.details.map((b) =>
              b.type === 'checklist' ? { ...b, checked } : b,
            ),
          },
          'project',
          [card],
          today,
          ctx,
        ).save[0],
      );
    const done = tick(true, must(first.save[0]));
    expect(done).toMatchObject({ status: 'done' });
    expect(done.doneAt).not.toBeNull();
    const open = tick(false, done);
    expect(open).toMatchObject({ status: 'active', doneAt: null });
  });

  it('turns draft subtask cards active when the project is filed', () => {
    const draft = project(['Pick tiles'], { status: 'draft', tabId: null });
    const first = syncSubtasks(draft, 'project', [], today, ctx);
    const filed = { ...first.project, status: 'active' as const, tabId: 'someday' };
    const { save } = syncSubtasks(filed, 'project', first.save, today, ctx);
    expect(save[0]).toMatchObject({ status: 'active', filedOn: today });
  });

  it('removes the cards of removed or emptied lines, and stray cards of the project', () => {
    const p = project(['Pick tiles', 'Call plumber']);
    const first = syncSubtasks(p, 'project', [], today, ctx);
    const stray = createCard({ categoryId: 'oneTime', projectId: p.id, status: 'active' }, ctx);
    const edited: Card = {
      ...first.project,
      details: first.project.details
        .filter((b) => b.type !== 'checklist' || b.text !== 'Call plumber')
        .map((b) => (b.type === 'checklist' ? { ...b, text: '  ' } : b)),
    };
    const {
      project: after,
      save,
      remove,
    } = syncSubtasks(edited, 'project', [...first.save, stray], today, ctx);
    expect(save).toEqual([]);
    expect(remove.sort()).toEqual([...first.save.map((c) => c.id), stray.id].sort());
    expect(items(after).map((i) => i.subtaskCardId)).toEqual([null]);
  });

  it('removes every subtask card when the card is no longer a project', () => {
    const p = project(['Pick tiles']);
    const first = syncSubtasks(p, 'project', [], today, ctx);
    const idea = { ...first.project, categoryId: 'idea' };
    const { project: after, save, remove } = syncSubtasks(idea, 'idea', first.save, today, ctx);
    expect(save).toEqual([]);
    expect(remove).toEqual([first.save[0]?.id]);
    expect(items(after).map((i) => i.subtaskCardId)).toEqual([null]);
  });

  it('works for a custom category that behaves like a project', () => {
    const p = project(['Pick tiles'], { categoryId: 'bigJobs' });
    expect(syncSubtasks(p, 'project', [], today, ctx).save).toHaveLength(1);
  });
});

describe('followSubtask (a subtask card changed elsewhere: its line follows)', () => {
  const p = project(['Pick tiles', 'Call plumber']);
  const { project: linked, save } = syncSubtasks(p, 'project', [], today, ctx);
  const tiles = must(save[0]);

  it('ticks the line of a done card, and unticks it when the card re-opens', () => {
    const ticked = followSubtask(linked, { ...tiles, status: 'done' }, ctx);
    expect(items(ticked).map((i) => i.checked)).toEqual([true, false]);
    const unticked = followSubtask(ticked, { ...tiles, status: 'active' }, ctx);
    expect(items(unticked).map((i) => i.checked)).toEqual([false, false]);
  });

  it('renames the line after the card’s title, without the project part', () => {
    const renamed = followSubtask(
      linked,
      { ...tiles, title: 'Kitchen remodel: Choose tiles' },
      ctx,
    );
    expect(items(renamed).map((i) => i.text)).toEqual(['Choose tiles', 'Call plumber']);
    const plain = followSubtask(linked, { ...tiles, title: ' Grout ' }, ctx);
    expect(items(plain).map((i) => i.text)).toEqual(['Grout', 'Call plumber']);
    expect(followSubtask(linked, { ...tiles, title: 'Kitchen remodel: ' }, ctx)).toBe(linked);
  });

  it('returns the same project when the line already matches, or the card is not its', () => {
    expect(followSubtask(linked, tiles, ctx)).toBe(linked);
    const other = createCard({ categoryId: 'oneTime', status: 'done' }, ctx);
    expect(followSubtask(linked, other, ctx)).toBe(linked);
  });
});

describe('withoutSubtask (deleting a subtask card removes its line)', () => {
  it('drops the line linked to the card', () => {
    const p = project(['Pick tiles', 'Call plumber']);
    const { project: linked, save } = syncSubtasks(p, 'project', [], today, ctx);
    const after = withoutSubtask(linked, must(save[0]), ctx);
    expect(items(after).map((i) => i.text)).toEqual(['Call plumber']);
    expect(withoutSubtask(after, must(save[0]), ctx)).toBe(after);
  });
});

describe('subtaskPlace (the abbreviation beside a scheduled line)', () => {
  const card = (overrides: Partial<Card>) =>
    createCard({ categoryId: 'oneTime', status: 'active', ...overrides }, ctx);

  it('is null while the card travels with the project', () => {
    expect(subtaskPlace(card({}), today, SETTINGS)).toBeNull();
  });

  it('names the tab of a date, or the tab the card is filed in', () => {
    expect(subtaskPlace(card({ dueDate: d('2026-12-05') }), today, SETTINGS)?.label).toBe(
      'Saturday',
    );
    expect(subtaskPlace(card({ tabId: 'nextWeek' }), today, SETTINGS)?.label).toBe('Next week');
    expect(subtaskPlace(card({ tabId: 'spring' }), today, SETTINGS)?.abbreviation).toBeTruthy();
  });

  it('is null for a done card, or a tab that no longer exists', () => {
    expect(subtaskPlace(card({ tabId: 'nextWeek', status: 'done' }), today, SETTINGS)).toBeNull();
    expect(subtaskPlace(card({ tabId: 'gone' }), today, SETTINGS)).toBeNull();
  });
});

describe('projectLines (the subtask list on the project card, 6.2b)', () => {
  it('lists the open lines first, then the ticked ones, with their card and where it is scheduled', () => {
    const p = project(['Pick tiles', '', ['Call plumber', true], 'Buy grout']);
    const { project: linked, save } = syncSubtasks(p, 'project', [], today, ctx);
    const [tiles, plumber] = save;
    const scheduled = { ...must(tiles), dueDate: d('2026-12-05') };
    const rows = projectLines(linked, [scheduled, must(plumber)], today, SETTINGS);
    expect(rows.map((r) => [r.line.text, r.line.checked, r.card?.id, r.place?.id ?? null])).toEqual(
      [
        ['Pick tiles', false, scheduled.id, 'sat'],
        // Saved before its card was made: listed, with no card yet.
        ['Buy grout', false, undefined, null],
        ['Call plumber', true, plumber?.id, null],
      ],
    );
  });

  it('keeps the project’s order within the open lines and within the ticked ones', () => {
    const p = project([['A', true], 'B', ['C', true], 'D', 'E']);
    expect(projectLines(p, [], today, SETTINGS).map((r) => r.line.text)).toEqual([
      'B',
      'D',
      'E',
      'A',
      'C',
    ]);
  });

  it('is empty for a project with no subtasks', () => {
    expect(projectLines(project([]), [], today, SETTINGS)).toEqual([]);
  });
});

describe('scheduleSubtask (6.3a)', () => {
  const card = () => {
    const { save } = syncSubtasks(project(['Call plumber']), 'project', [], today, ctx);
    return must(save[0]);
  };

  it('puts the card behind a folder like any one-time card, and the line shows it', () => {
    const later = testCtx('2026-12-03T15:00:00Z');
    const sat = scheduleSubtask(card(), { tabId: 'sat' }, today, SETTINGS, later);
    expect(sat).toMatchObject({ dueDate: '2026-12-05', tabId: null, status: 'active' });
    expect(sat.filedOn).toBe(today);
    expect(sat.updatedAt).toBe('2026-12-03T15:00:00.000Z');
    expect(subtaskPlace(sat, today, SETTINGS)?.id).toBe('sat');
    const someday = scheduleSubtask(sat, { tabId: 'someday' }, today, SETTINGS, ctx);
    expect(someday).toMatchObject({ dueDate: null, tabId: 'someday' });
  });

  it('can be scheduled for today, or on a date', () => {
    expect(scheduleSubtask(card(), { tabId: 'thu' }, today, SETTINGS, ctx).dueDate).toBe(today);
    const dated = scheduleSubtask(card(), { date: d('2027-01-20') }, today, SETTINGS, ctx);
    expect(dated).toMatchObject({ dueDate: '2027-01-20', tabId: null });
  });

  it('keeps a draft subtask a draft (its project is still being written)', () => {
    const draft = { ...card(), status: 'draft' as const };
    expect(scheduleSubtask(draft, { tabId: 'sat' }, today, SETTINGS, ctx).status).toBe('draft');
  });

  it('goes back to travelling with the project: no tab, no date', () => {
    const sat = {
      ...scheduleSubtask(card(), { tabId: 'sat' }, today, SETTINGS, ctx),
      needsReschedule: true,
    };
    const back = scheduleSubtask(sat, 'project', today, SETTINGS, ctx);
    expect(back).toMatchObject({ dueDate: null, tabId: null, needsReschedule: false });
    expect(subtaskPlace(back, today, SETTINGS)).toBeNull();
  });
});

describe('subtaskMenuTabs (where a subtask can be scheduled, 6.3a)', () => {
  it('offers today first, then the folders a one-time card can be skipped to', () => {
    const ids = subtaskMenuTabs(today, SETTINGS).map((t) => t.id);
    expect(ids.slice(0, 4)).toEqual(['thu', 'fri', 'sat', 'sun']);
    expect(ids).toContain('someday');
    expect(ids).not.toContain('archive');
  });
});
