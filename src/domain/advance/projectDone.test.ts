import { describe, expect, it } from 'vitest';
import { checklistItem, createCard, textBlock, type Card, type ChecklistItem } from '../model';
import { archiveProject, finishesProject, isFinished, redoProject } from './projectDone';
import { d, SETTINGS, testCtx } from './testkit';

const ctx = testCtx('2026-12-03T12:00:00Z');
const today = d('2026-12-03'); // Thursday

function project(items: [string, boolean][], overrides: Partial<Card> = {}): Card {
  return createCard(
    {
      categoryId: 'project',
      title: 'Kitchen remodel',
      status: 'active',
      tabId: 'someday',
      details: [textBlock('Notes', ctx), ...items.map(([t, c]) => checklistItem(t, ctx, c))],
      ...overrides,
    },
    ctx,
  );
}

const lines = (card: Card) =>
  card.details.filter((b): b is ChecklistItem => b.type === 'checklist');

describe('isFinished (WL 8.6)', () => {
  it('is true when every filled line is ticked', () => {
    expect(
      isFinished(
        project([
          ['Tiles', true],
          ['Plumber', true],
        ]),
      ),
    ).toBe(true);
    expect(
      isFinished(
        project([
          ['Tiles', true],
          ['Plumber', false],
        ]),
      ),
    ).toBe(false);
  });

  it('ignores empty lines, and a project with no lines is never finished by ticks', () => {
    expect(
      isFinished(
        project([
          ['Tiles', true],
          ['  ', false],
        ]),
      ),
    ).toBe(true);
    expect(isFinished(project([]))).toBe(false);
    expect(isFinished(project([['', false]]))).toBe(false);
  });
});

describe('finishesProject', () => {
  const open = project([
    ['Tiles', true],
    ['Plumber', false],
  ]);
  const done = project([
    ['Tiles', true],
    ['Plumber', true],
  ]);

  it('is true when a save ticks the last open line', () => {
    expect(finishesProject(open, done, 'project')).toBe(true);
  });

  it('is false when it was already finished, or is still open', () => {
    expect(finishesProject(done, done, 'project')).toBe(false);
    expect(finishesProject(open, open, 'project')).toBe(false);
  });

  it('is false for a new project, a draft, a finished one, or another kind of card', () => {
    expect(finishesProject(undefined, done, 'project')).toBe(false);
    expect(
      finishesProject({ ...open, status: 'draft' }, { ...done, status: 'draft' }, 'project'),
    ).toBe(false);
    expect(finishesProject(open, { ...done, status: 'archived' }, 'project')).toBe(false);
    expect(finishesProject(open, done, 'idea')).toBe(false);
  });
});

describe('archiveProject', () => {
  it('puts the project in Archive, finished or not', () => {
    for (const status of ['active', 'done'] as const) {
      const after = archiveProject(project([['Tiles', true]], { status }), today, SETTINGS, ctx);
      expect(after).toMatchObject({ status: 'archived', tabId: 'archive', dueDate: null });
      expect(after.filedOn).toBe('2026-12-03');
    }
  });
});

describe('redoProject: reschedule, to do it again', () => {
  const subtask = (id: string, overrides: Partial<Card>): Card => ({
    ...createCard(
      { categoryId: 'oneTime', title: `Kitchen remodel: ${id}`, projectId: 'p', ...overrides },
      ctx,
    ),
    id,
  });

  it('unticks every line and files the project where asked, active again', () => {
    const done = {
      ...project([
        ['Tiles', true],
        ['Plumber', true],
      ]),
      status: 'done' as const,
      doneAt: 'x',
    };
    const { project: after } = redoProject(done, [], { tabId: 'nextMonth' }, today, SETTINGS, ctx);
    expect(lines(after).map((l) => l.checked)).toEqual([false, false]);
    expect(after).toMatchObject({
      status: 'active',
      doneAt: null,
      tabId: 'nextMonth',
      dueDate: null,
    });
    // The notes stay.
    expect(after.details[0]).toEqual(done.details[0]);
  });

  it('files it on a date, or behind a day tab', () => {
    const p = project([['Tiles', true]]);
    expect(
      redoProject(p, [], { date: d('2027-03-01') }, today, SETTINGS, ctx).project.dueDate,
    ).toBe('2027-03-01');
    expect(redoProject(p, [], { tabId: 'sat' }, today, SETTINGS, ctx).project.dueDate).toBe(
      '2026-12-05',
    );
  });

  it('reopens its subtask cards, back with the project and no longer scheduled', () => {
    const p = project([
      ['Tiles', true],
      ['Plumber', true],
    ]);
    const tiles = subtask('tiles', { status: 'done', doneAt: 'x', dueDate: d('2026-12-01') });
    const plumber = subtask('plumber', { status: 'done', doneAt: 'x', tabId: 'nextWeek' });
    const { subtasks } = redoProject(
      p,
      [tiles, plumber],
      { tabId: 'someday' },
      today,
      SETTINGS,
      ctx,
    );
    expect(subtasks.map((c) => [c.id, c.status, c.doneAt, c.tabId, c.dueDate])).toEqual([
      ['tiles', 'active', null, null, null],
      ['plumber', 'active', null, null, null],
    ]);
  });
});
