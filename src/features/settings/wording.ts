import type { RoutineTextSize } from '@domain/model';

/** Names of the routine text sizes in Settings (D-108, D-148). */
export const TEXT_SIZE_LABELS: Record<RoutineTextSize, string> = {
  asCards: 'Same as card text',
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
};
