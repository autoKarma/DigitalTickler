import type { BulkChange } from '@state/appStore';

/** "1 card", "3 cards". */
export const cardCount = (n: number) => (n === 1 ? '1 card' : `${String(n)} cards`);

const count = (change: BulkChange, reason: BulkChange['left'][number]['reason']) =>
  change.left.filter((x) => x.reason === reason).length;

/** What Move left out, in a sentence (or nothing). */
function leftOut(change: BulkChange): string {
  const parts: string[] = [];
  const repeating = count(change, 'repeating');
  const untitled = count(change, 'untitled');
  if (repeating > 0) {
    parts.push(
      repeating === 1
        ? '1 repeating card stays on its schedule.'
        : `${String(repeating)} repeating cards stay on their schedule.`,
    );
  }
  if (untitled > 0) {
    parts.push(
      untitled === 1
        ? '1 draft has no title, so it wasn’t moved.'
        : `${String(untitled)} drafts have no title, so they weren’t moved.`,
    );
  }
  return parts.join(' ');
}

const join = (...parts: string[]) => parts.filter((p) => p !== '').join(' ');

/**
 * After Move: "Moved 3 cards to Someday (2 paused). 1 repeating card stays on its schedule."
 */
export function moveMessage(
  change: BulkChange,
  where: string,
  /** How many of the moved cards were paused, and whether `where` is a day (D-136). */
  { paused = 0, dated = true }: { paused?: number; dated?: boolean } = {},
): string {
  const n = change.changed.length;
  const moved =
    n === 0
      ? 'No cards moved.'
      : paused === 0
        ? `Moved ${cardCount(n)} to ${where}.`
        : paused === n
          ? `Paused ${cardCount(n)} ${dated ? 'till' : 'in'} ${where}.`
          : `Moved ${cardCount(n)} to ${where} (${String(paused)} paused).`;
  return join(moved, leftOut(change));
}

export function archiveMessage(change: BulkChange): string {
  return `Archived ${cardCount(change.changed.length)}.`;
}

/** After Restore; a recurring card whose schedule has ended stays archived. */
export function restoreMessage(change: BulkChange): string {
  const n = change.changed.length;
  const ended = count(change, 'unchanged');
  return join(
    n === 0 ? 'No cards restored.' : `Restored ${cardCount(n)}.`,
    ended === 0
      ? ''
      : ended === 1
        ? '1 card’s schedule has ended, so it stays archived.'
        : `${String(ended)} cards’ schedules have ended, so they stay archived.`,
  );
}

/** After Change type: "Changed 3 cards to Recurring." */
export function retypeMessage(change: BulkChange, typeName: string): string {
  const n = change.changed.length;
  return n === 0 ? 'Nothing changed.' : `Changed ${cardCount(n)} to ${typeName}.`;
}

export function deleteMessage(n: number): string {
  return `Deleted ${cardCount(n)}.`;
}
