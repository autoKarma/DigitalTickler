import type { ModeId } from '@domain/model';

interface ModeOption {
  id: ModeId;
  name: string;
  description: string;
  available: boolean;
}

/** The three card-box layouts (WL 4). Only Days + Seasons exists until Phase 10. */
export const MODE_OPTIONS: readonly ModeOption[] = [
  {
    id: 'daysSeasons',
    name: 'Days + Seasons',
    description:
      'A tab for each day of the coming week, then Next week, This month, Next month, the four seasons and Someday.',
    available: true,
  },
  {
    id: 'classic',
    name: 'Classic tickler',
    description: 'Tabs 1 to 31 for the days of the month, plus the twelve months.',
    available: false,
  },
  {
    id: 'broad',
    name: 'Daily / Weekly / Monthly',
    description: 'Three broad tabs for a simpler box.',
    available: false,
  },
];
