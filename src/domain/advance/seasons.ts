import { daysInMonth, type LocalDate } from '../model/localDate';
import { fromParts, parts, SEASONS, type Season } from '../tabs/dates';

export interface SeasonSpan {
  season: Season;
  start: LocalDate;
  end: LocalDate;
}

/** The season occurrence that ends in `year` (winter runs Dec of the year before to Feb). */
export function seasonEndingIn(season: Season, year: number): SeasonSpan {
  switch (season) {
    case 'spring':
      return { season, start: fromParts(year, 3, 1), end: fromParts(year, 5, 31) };
    case 'summer':
      return { season, start: fromParts(year, 6, 1), end: fromParts(year, 8, 31) };
    case 'fall':
      return { season, start: fromParts(year, 9, 1), end: fromParts(year, 11, 30) };
    case 'winter':
      return {
        season,
        start: fromParts(year - 1, 12, 1),
        end: fromParts(year, 2, daysInMonth(year, 2)),
      };
  }
}

/** Season occurrences that ended after `from` and on or before the day before `to`. */
export function seasonsEndedBetween(from: LocalDate, to: LocalDate): SeasonSpan[] {
  const spans: SeasonSpan[] = [];
  for (let year = parts(from).year; year <= parts(to).year; year += 1) {
    for (const season of SEASONS) {
      const span = seasonEndingIn(season, year);
      if (span.end >= from && span.end < to) spans.push(span);
    }
  }
  return spans.sort((a, b) => (a.end < b.end ? -1 : 1));
}
