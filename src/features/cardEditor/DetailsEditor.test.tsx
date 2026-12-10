import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DetailBlock } from '@domain/model';
import { DetailsEditor } from './DetailsEditor';

const sizedLines = vi.hoisted(() => [] as string[]);
vi.mock('@ui/keyboard/autosize', () => ({
  autosize: (element: HTMLTextAreaElement | null) => {
    if (element) sizedLines.push(element.value);
  },
}));

const item = (id: string, text: string): DetailBlock => ({
  id,
  type: 'checklist',
  text,
  checked: false,
  subtaskCardId: null,
});

function editor(blocks: DetailBlock[]) {
  return (
    <DetailsEditor
      blocks={blocks}
      newId={() => 'new'}
      focus={null}
      onEdit={() => undefined}
      onChecked={() => undefined}
      onCurrentLine={() => undefined}
    />
  );
}

describe('DetailsEditor line sizing (13.3)', () => {
  beforeEach(() => {
    sizedLines.length = 0;
  });

  it('sizes every line when it opens', () => {
    render(editor([item('a', 'Milk'), item('b', 'Eggs'), item('c', 'Bread')]));
    expect(sizedLines).toEqual(['Milk', 'Eggs', 'Bread']);
  });

  it('sizes only the line being typed in, however long the checklist', () => {
    const lines = Array.from({ length: 12 }, (_, i) => item(`l${String(i)}`, `Item ${String(i)}`));
    const { rerender } = render(editor(lines));
    sizedLines.length = 0;
    const typed = lines.map((b, i) => (i === 11 ? item(b.id, 'Item 11 and more') : b));
    rerender(editor(typed));
    expect(sizedLines).toEqual(['Item 11 and more']);
  });

  it('sizes a new line, and a line that comes back after being removed', () => {
    const { rerender } = render(editor([item('a', 'Milk')]));
    rerender(editor([item('a', 'Milk'), item('b', '')]));
    rerender(editor([item('a', 'Milk')]));
    sizedLines.length = 0;
    rerender(editor([item('a', 'Milk'), item('b', '')]));
    expect(sizedLines).toEqual(['']);
  });

  it('does nothing when nothing changed', () => {
    const blocks = [item('a', 'Milk'), item('b', 'Eggs')];
    const { rerender } = render(editor(blocks));
    sizedLines.length = 0;
    rerender(editor([...blocks]));
    expect(sizedLines).toEqual([]);
  });
});
