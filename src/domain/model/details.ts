/**
 * Editing a card's details (WL 7.4.4): free-text lines and checklist items, edited line by
 * line. Pure functions; each returns the new blocks and where the caret should go.
 */
import type { ChecklistItem, DetailBlock, TextBlock } from './card';
import type { ModelContext } from './ids';

export interface Caret {
  id: string;
  caret: number;
}

export interface DetailsEdit {
  blocks: DetailBlock[];
  focus: Caret;
}

type Ids = Pick<ModelContext, 'newId'>;

const asText = (b: DetailBlock, text = b.text): TextBlock => ({ id: b.id, type: 'text', text });
const asItem = (b: DetailBlock, text = b.text, checked = false): ChecklistItem => ({
  id: b.id,
  type: 'checklist',
  text,
  checked,
  subtaskCardId: b.type === 'checklist' ? b.subtaskCardId : null,
});

/** Typing one of these at the start of a text line makes it a checklist item. */
const CHECKLIST_PREFIX = /^(\[ ?\]|-) /;

/** The details as the editor shows them: an empty card gets one empty text line. */
export function editableDetails(blocks: readonly DetailBlock[], ids: Ids): DetailBlock[] {
  return blocks.length > 0
    ? (blocks as DetailBlock[])
    : [{ id: ids.newId(), type: 'text', text: '' }];
}

function replace(blocks: readonly DetailBlock[], id: string, ...next: DetailBlock[]) {
  return blocks.flatMap((b) => (b.id === id ? next : [b]));
}

export function setText(
  blocks: readonly DetailBlock[],
  id: string,
  text: string,
  caret: number,
): DetailsEdit {
  const block = blocks.find((b) => b.id === id);
  if (!block) return { blocks: [...blocks], focus: { id, caret } };
  const prefix = block.type === 'text' ? CHECKLIST_PREFIX.exec(text) : null;
  if (prefix) {
    const cut = prefix[0].length;
    return {
      blocks: replace(blocks, id, asItem(block, text.slice(cut))),
      focus: { id, caret: Math.max(0, caret - cut) },
    };
  }
  const next = block.type === 'text' ? asText(block, text) : { ...block, text };
  return { blocks: replace(blocks, id, next), focus: { id, caret } };
}

/** Enter: split the line at the caret; an empty checklist item becomes a text line. */
export function splitBlock(
  blocks: readonly DetailBlock[],
  id: string,
  caret: number,
  ids: Ids,
): DetailsEdit {
  const block = blocks.find((b) => b.id === id);
  if (!block) return { blocks: blocks as DetailBlock[], focus: { id, caret } };
  if (block.type === 'checklist' && block.text === '') {
    return { blocks: replace(blocks, id, asText(block)), focus: { id, caret: 0 } };
  }
  const before = block.text.slice(0, caret);
  const after = block.text.slice(caret);
  const newId = ids.newId();
  const second: DetailBlock =
    block.type === 'checklist'
      ? { id: newId, type: 'checklist', text: after, checked: false, subtaskCardId: null }
      : { id: newId, type: 'text', text: after };
  return {
    blocks: replace(blocks, id, { ...block, text: before }, second),
    focus: { id: newId, caret: 0 },
  };
}

/** Backspace at the start of a line: a checklist item becomes text; text joins the line above. */
export function mergeBackward(blocks: readonly DetailBlock[], id: string): DetailsEdit {
  const index = blocks.findIndex((b) => b.id === id);
  const block = blocks[index];
  if (block?.type === 'checklist') {
    return { blocks: replace(blocks, id, asText(block)), focus: { id, caret: 0 } };
  }
  const previous = blocks[index - 1];
  if (!block || !previous) return { blocks: blocks as DetailBlock[], focus: { id, caret: 0 } };
  const joined = { ...previous, text: previous.text + block.text };
  return {
    blocks: blocks.filter((b) => b.id !== id).map((b) => (b.id === previous.id ? joined : b)),
    focus: { id: previous.id, caret: previous.text.length },
  };
}

/** The Checklist button: switch the line between text and an unchecked checklist item. */
export function toggleChecklist(blocks: readonly DetailBlock[], id: string): DetailsEdit {
  const block = blocks.find((b) => b.id === id);
  if (!block) return { blocks: blocks as DetailBlock[], focus: { id, caret: 0 } };
  const next = block.type === 'checklist' ? asText(block) : asItem(block);
  return { blocks: replace(blocks, id, next), focus: { id, caret: block.text.length } };
}

export function setChecked(
  blocks: readonly DetailBlock[],
  id: string,
  checked: boolean,
): DetailBlock[] {
  return blocks.map((b) => (b.id === id && b.type === 'checklist' ? { ...b, checked } : b));
}

/**
 * The card's whole text as plain lines, to select or copy at once (quick fix, D-178): the
 * title, a blank line, then each line of the details, checklist items with ☐ or ☑. Empty
 * lines at the end are left out; a missing title or no details leaves out the blank line.
 */
export function wholeText(title: string, blocks: readonly DetailBlock[]): string {
  const lines = blocks.map((block) =>
    block.type === 'checklist' ? `${block.checked ? '☑' : '☐'} ${block.text}` : block.text,
  );
  while (lines.length > 0 && (lines.at(-1) ?? '').trim() === '') lines.pop();
  const heading = title.trim();
  return [heading, lines.join('\n')].filter((part) => part !== '').join('\n\n');
}
