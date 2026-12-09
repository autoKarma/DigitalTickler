/**
 * Follow-up cards (WL "Added later" 1; D-116, D-191). Finishing a one-time card that needs
 * another step ("called the doctor, left a message") makes a new card linked to it through
 * `followUpOf`. Follow-ups can have follow-ups of their own: a chain.
 */
import { createCard, type Card } from '../model/card';
import type { ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import { addDays } from '../tabs';

const PREFIX = 'Follow up';

/**
 * "Follow up: <title>". A follow-up of a follow-up keeps the same title rather than
 * stacking the prefix ("Follow up: Follow up: …").
 */
export function followUpTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed === '') return PREFIX;
  if (trimmed.toLowerCase().startsWith(`${PREFIX.toLowerCase()}:`)) return trimmed;
  return `${PREFIX}: ${trimmed}`;
}

/**
 * A new one-time draft that follows up `original` (D-191): titled from it, dated tomorrow
 * (so it files behind Tomorrow in every mode), in the same zone and for the same people.
 * Notes, color and schedule are not copied. The editor opens on it; the user can change
 * anything before filing.
 */
export function makeFollowUp(original: Card, today: LocalDate, ctx: ModelContext): Card {
  return createCard(
    {
      categoryId: 'oneTime',
      title: followUpTitle(original.title),
      dueDate: addDays(today, 1),
      zoneId: original.zoneId,
      ownerId: original.ownerId,
      assigneeId: original.assigneeId,
      followUpOf: original.id,
    },
    ctx,
  );
}

/** The card `card` follows up: null if it isn't a follow-up, `'missing'` if that was deleted. */
export function followUpOrigin(card: Card, cards: readonly Card[]): Card | 'missing' | null {
  if (card.followUpOf === null) return null;
  return cards.find((c) => c.id === card.followUpOf) ?? 'missing';
}

const byCreation = (a: Card, b: Card) =>
  a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : 1;

/** The follow-ups made from the card `id`, oldest first. */
export function followUpsOf(id: string, cards: readonly Card[]): Card[] {
  return cards.filter((c) => c.followUpOf === id).sort(byCreation);
}

/**
 * The whole chain the card `id` belongs to, oldest first (D-191): back to the first card
 * still there, then every follow-up from it, one branch at a time (a card followed up twice
 * lists the first follow-up and all of its own before the second). The same list from any
 * card in the chain. A broken link that loops is followed only once. Empty if `id` is
 * unknown.
 */
export function followUpChain(id: string, cards: readonly Card[]): Card[] {
  const byId = new Map(cards.map((c) => [c.id, c]));
  let root = byId.get(id);
  if (!root) return [];
  const seen = new Set([root.id]);
  for (let up = byId.get(root.followUpOf ?? ''); up && !seen.has(up.id);) {
    seen.add(up.id);
    root = up;
    up = byId.get(up.followUpOf ?? '');
  }

  const chain: Card[] = [];
  const listed = new Set<string>();
  const visit = (card: Card) => {
    if (listed.has(card.id)) return;
    listed.add(card.id);
    chain.push(card);
    for (const next of followUpsOf(card.id, cards)) visit(next);
  };
  visit(root);
  return chain;
}
