/**
 * Short labels for the card type buttons when their names don't fit on a phone (part 7.5,
 * D-161): one letter where it tells the type apart (D R O I P), else two or three, else the
 * whole name. Pure, so the editor and its tests agree on every label.
 */

/** The name from its first letter or digit on ("  ★ Health" → "Health"). */
function core(name: string): string {
  return name.trim().replace(/^[^\p{L}\p{N}]+/u, '');
}

/** The labels to try, shortest first: first letter, initials or two letters, three, then longer. */
function candidates(name: string): string[] {
  const text = core(name);
  if (text === '') return [];
  const words = text.split(/\s+/).filter((w) => w !== '');
  const prefixes = Array.from({ length: text.length }, (_, i) => text.slice(0, i + 1));
  const second =
    words.length > 1 && words.length <= 3
      ? words.map((w) => (w[0] ?? '').toUpperCase()).join('')
      : prefixes[1];
  return [prefixes[0], second, ...prefixes.slice(2)]
    .filter((label): label is string => label !== undefined)
    .map((label) => (label[0] ?? '').toUpperCase() + label.slice(1));
}

const same = (a: string | undefined, b: string | undefined) =>
  a !== undefined && a.toLowerCase() === b?.toLowerCase();

/**
 * One short label per name, in the same order. Each name takes its shortest label that no
 * other name has at the same length step (case ignored); a name nothing tells apart keeps
 * its whole name.
 */
export function typeAbbreviations(names: readonly string[]): string[] {
  const lists = names.map(candidates);
  const picked = names.map((name, i) => {
    const mine = lists[i] ?? [];
    const step = mine.findIndex(
      (label, k) => !lists.some((other, j) => j !== i && same(other[k], label)),
    );
    return step === -1 ? name.trim() : (mine[step] ?? name.trim());
  });
  // A label two names still share (very rare) gives way to the whole names.
  return picked.map((label, i) =>
    picked.some((other, j) => j !== i && same(other, label)) ? (names[i] ?? '').trim() : label,
  );
}
