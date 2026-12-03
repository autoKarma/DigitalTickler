import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppStore } from '@state/index';
import { DAY_CHECK_MS, useDayRefresh } from './useDayRefresh';

function fakeStore() {
  const refreshDay = vi.fn(() => Promise.resolve());
  return { store: { getState: () => ({ refreshDay }) } as unknown as AppStore, refreshDay };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('useDayRefresh', () => {
  it('checks for a new day every minute and whenever the app is shown', () => {
    vi.useFakeTimers();
    const { store, refreshDay } = fakeStore();
    const { unmount } = renderHook(() => {
      useDayRefresh(store);
    });
    expect(refreshDay).not.toHaveBeenCalled();
    vi.advanceTimersByTime(DAY_CHECK_MS);
    expect(refreshDay).toHaveBeenCalledTimes(1);
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
    expect(refreshDay).toHaveBeenCalledTimes(3);

    unmount();
    vi.advanceTimersByTime(DAY_CHECK_MS);
    window.dispatchEvent(new Event('focus'));
    expect(refreshDay).toHaveBeenCalledTimes(3);
  });

  it('does not check while the app is hidden', () => {
    const { store, refreshDay } = fakeStore();
    const spy = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    renderHook(() => {
      useDayRefresh(store);
    });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(refreshDay).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
