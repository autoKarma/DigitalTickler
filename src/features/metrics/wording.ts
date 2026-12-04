import type { MetricsDisplay, ResetInterval } from '@domain/model';
import type { SwatchChoice } from '@ui/SwatchPicker/SwatchPicker';
import { metricsCompletePresets, metricsSkipPresets } from '@ui/tokens/palette';

/** How the metrics settings read, in Settings and in a card's panel (part 4.3). */
export const INTERVAL_LABELS: Record<ResetInterval, string> = {
  auto: 'Auto (by how often it’s due)',
  month: 'Every month',
  year: 'Every year',
  manual: 'Only when I reset',
};

export const DISPLAY_LABELS: Record<MetricsDisplay, string> = {
  ratio: 'Ratio (12/15)',
  percent: 'Percentage (80%)',
};

/** A card's choice that follows the global setting. */
export const AS_IN_SETTINGS = 'As in Settings';

/** The card's own darker shade, or the light gray (null in the settings). */
export const DEFAULT_COLOR = { id: 'default', label: 'Default' } as const;
export const GLOBAL_COLOR = { id: 'global', label: AS_IN_SETTINGS } as const;

function presetChoices(presets: readonly { name: string; color: string }[]): SwatchChoice[] {
  return presets.map(({ name, color }) => ({ id: color, label: name, color }));
}

export const completeChoices = presetChoices(metricsCompletePresets);
export const skipChoices = presetChoices(metricsSkipPresets);
