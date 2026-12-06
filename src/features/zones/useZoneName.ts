import { useMemo } from 'react';
import { useAppStore } from '@state/index';

/** Zone names by id, for the second line of a card's corner (WL 7.4.2; part 8.3). */
export function useZoneNames(): ReadonlyMap<string, string> {
  const zones = useAppStore((s) => s.zones);
  return useMemo(() => new Map(zones.map((z) => [z.id, z.name.trim()])), [zones]);
}

/** The name of the card's zone, if it is in one. */
export function useZoneName(zoneId: string | null): string | undefined {
  return useAppStore((s) =>
    zoneId === null ? undefined : s.zones.find((z) => z.id === zoneId)?.name.trim(),
  );
}
