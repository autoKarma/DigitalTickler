/** The step titles typed, one per line, without the empty ones (part 9.3). */
export function stepTitles(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}
