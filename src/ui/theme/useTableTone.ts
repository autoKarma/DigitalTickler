import { useEffect } from 'react';

export type TableTone = 'past';

/**
 * Lays the screen on a differently colored table while it is shown (the catch-up screen,
 * D-086): sets `data-table` on `<html>`, which `global.css` maps to a theme color.
 */
export function useTableTone(tone: TableTone): void {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.table = tone;
    return () => {
      delete root.dataset.table;
    };
  }, [tone]);
}
