import { describe, expect, it } from 'vitest';
import { checklistItem, textBlock, type DetailBlock } from './card';
import {
  editableDetails,
  mergeBackward,
  setChecked,
  setText,
  splitBlock,
  toggleChecklist,
  wholeText,
} from './details';
import { sequentialIds } from './ids';

const ctx = { newId: sequentialIds('b') };
const text = (id: string, t: string): DetailBlock => ({ id, type: 'text', text: t });
const item = (id: string, t: string, checked = false): DetailBlock => ({
  id,
  type: 'checklist',
  text: t,
  checked,
  subtaskCardId: null,
});
const fresh = () => ({ newId: sequentialIds('n') });

describe('editableDetails', () => {
  it('gives an empty card one empty text line to type in', () => {
    expect(editableDetails([], fresh())).toEqual([text('n-1', '')]);
  });

  it('leaves existing details alone', () => {
    const blocks = [textBlock('hi', ctx)];
    expect(editableDetails(blocks, fresh())).toBe(blocks);
  });
});

describe('setText', () => {
  it('changes the text of one block', () => {
    const { blocks, focus } = setText([text('a', ''), item('b', 'x')], 'b', 'milk', 4);
    expect(blocks).toEqual([text('a', ''), item('b', 'milk')]);
    expect(focus).toEqual({ id: 'b', caret: 4 });
  });

  it.each([
    ['[] buy milk', 'buy milk'],
    ['[ ] buy milk', 'buy milk'],
    ['- buy milk', 'buy milk'],
    ['- ', ''],
  ])('turns a text line starting with "%s" into a checklist item', (typed, rest) => {
    const { blocks, focus } = setText([text('a', '')], 'a', typed, typed.length);
    expect(blocks).toEqual([item('a', rest)]);
    expect(focus).toEqual({ id: 'a', caret: rest.length });
  });

  it('only converts at the start of a line, and not inside checklist items', () => {
    expect(setText([text('a', '')], 'a', 'a - b', 5).blocks).toEqual([text('a', 'a - b')]);
    expect(setText([item('a', '')], 'a', '- x', 3).blocks).toEqual([item('a', '- x')]);
    expect(setText([text('a', '')], 'a', '-x', 2).blocks).toEqual([text('a', '-x')]);
  });

  it('keeps the caret in place when converting a line that was edited in the middle', () => {
    const { focus } = setText([text('a', '-milk')], 'a', '- milk', 2);
    expect(focus).toEqual({ id: 'a', caret: 0 });
  });
});

describe('splitBlock (Enter)', () => {
  it('splits a text line at the caret into a new text line', () => {
    const { blocks, focus } = splitBlock([text('a', 'hello world')], 'a', 5, fresh());
    expect(blocks).toEqual([text('a', 'hello'), text('n-1', ' world')]);
    expect(focus).toEqual({ id: 'n-1', caret: 0 });
  });

  it('starts another unchecked checklist item after a checklist item', () => {
    const { blocks, focus } = splitBlock(
      [item('a', 'eggs', true), text('z', 'end')],
      'a',
      4,
      fresh(),
    );
    expect(blocks).toEqual([item('a', 'eggs', true), item('n-1', ''), text('z', 'end')]);
    expect(focus).toEqual({ id: 'n-1', caret: 0 });
  });

  it('turns an empty checklist item back into a text line', () => {
    const { blocks, focus } = splitBlock([item('a', 'eggs'), item('b', '')], 'b', 0, fresh());
    expect(blocks).toEqual([item('a', 'eggs'), text('b', '')]);
    expect(focus).toEqual({ id: 'b', caret: 0 });
  });

  it('does nothing for an unknown block', () => {
    const blocks = [text('a', '')];
    expect(splitBlock(blocks, 'x', 0, fresh()).blocks).toBe(blocks);
  });
});

describe('mergeBackward (Backspace at the start of a line)', () => {
  it('turns a checklist item into text first', () => {
    const { blocks, focus } = mergeBackward([text('a', 'x'), item('b', 'milk')], 'b');
    expect(blocks).toEqual([text('a', 'x'), text('b', 'milk')]);
    expect(focus).toEqual({ id: 'b', caret: 0 });
  });

  it('joins a text line onto the line before it', () => {
    const { blocks, focus } = mergeBackward([item('a', 'eggs'), text('b', ' and ham')], 'b');
    expect(blocks).toEqual([item('a', 'eggs and ham')]);
    expect(focus).toEqual({ id: 'a', caret: 4 });
  });

  it('does nothing on the first line', () => {
    const blocks = [text('a', 'x')];
    const result = mergeBackward(blocks, 'a');
    expect(result.blocks).toBe(blocks);
    expect(result.focus).toEqual({ id: 'a', caret: 0 });
  });
});

describe('toggleChecklist', () => {
  it('switches a line between text and an unchecked checklist item, keeping its text', () => {
    const once = toggleChecklist([text('a', 'milk')], 'a');
    expect(once.blocks).toEqual([item('a', 'milk')]);
    expect(toggleChecklist([item('a', 'milk', true)], 'a').blocks).toEqual([text('a', 'milk')]);
    expect(once.focus).toEqual({ id: 'a', caret: 4 });
  });
});

describe('setChecked', () => {
  it('ticks and unticks a checklist item, and ignores text lines', () => {
    expect(setChecked([item('a', 'x')], 'a', true)).toEqual([item('a', 'x', true)]);
    expect(setChecked([text('a', 'x')], 'a', true)).toEqual([text('a', 'x')]);
  });
});

describe('factories used by the editor', () => {
  it('builds checklist items with no subtask link', () => {
    expect(checklistItem('x', { newId: () => 'q' })).toEqual(item('q', 'x'));
  });
});

describe('wholeText (quick fix, D-178)', () => {
  it('gives the title, a blank line, then every line, checklist items with their boxes', () => {
    const blocks = [
      text('a', 'Before the trip:'),
      item('b', 'Passports', true),
      item('c', 'Chargers'),
      text('d', 'Call Sam'),
    ];
    expect(wholeText('Pack', blocks)).toBe(
      'Pack\n\nBefore the trip:\n☑ Passports\n☐ Chargers\nCall Sam',
    );
  });

  it('keeps blank lines between notes but drops trailing empty lines', () => {
    expect(
      wholeText('Note', [text('a', 'one'), text('b', ''), text('c', 'two'), text('d', '')]),
    ).toBe('Note\n\none\n\ntwo');
  });

  it('gives just the title, or just the details, when the other is empty', () => {
    expect(wholeText('Only a title', [text('a', '')])).toBe('Only a title');
    expect(wholeText('  ', [item('a', 'Milk')])).toBe('☐ Milk');
    expect(wholeText('', [])).toBe('');
  });
});
