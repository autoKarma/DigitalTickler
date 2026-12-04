import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useTableTone } from './useTableTone';

describe('useTableTone', () => {
  it('marks the page while the screen is shown, and clears it after', () => {
    const { unmount } = renderHook(() => {
      useTableTone('past');
    });
    expect(document.documentElement.dataset.table).toBe('past');
    unmount();
    expect(document.documentElement.dataset.table).toBeUndefined();
  });
});
