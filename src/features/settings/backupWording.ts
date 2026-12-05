import type { ImportError } from '@data/backup';

/** "Dec 1, 2026" in the user's language and time zone, for a stored time. */
export function formatDay(at: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(at));
}

const count = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`;

export interface DataCounts {
  cards: number;
  routines: number;
  /** Card types of the user's own. */
  types: number;
}

/** "42 cards, 3 routines and 2 card types of your own". */
export function describeCounts({ cards, routines, types }: DataCounts): string {
  const parts = [count(cards, 'card', 'cards'), count(routines, 'routine', 'routines')];
  if (types > 0) parts.push(count(types, 'card type of your own', 'card types of your own'));
  const last = parts.pop() ?? '';
  return parts.length > 0 ? `${parts.join(', ')} and ${last}` : last;
}

/** Why a file can't be imported, in words (D-156). */
export function importErrorText(error: ImportError): string {
  switch (error.code) {
    case 'invalidJson':
    case 'notABackup':
      return 'That file isn’t a Digital Tickler backup.';
    case 'newerVersion':
      return 'That backup was made by a newer version of Digital Tickler. Update the app, then try again.';
    case 'unsupportedVersion':
      return 'That backup’s version isn’t one this app knows.';
    default:
      return 'That backup is damaged, so it can’t be imported.';
  }
}
