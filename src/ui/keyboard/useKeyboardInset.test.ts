import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useKeyboardInset } from './useKeyboardInset';

class FakeViewport extends EventTarget {
  height = 800;
  offsetTop = 0;
}

const original = window.visualViewport;

afterEach(() => {
  Object.defineProperty(window, 'visualViewport', { value: original, configurable: true });
});

describe('useKeyboardInset', () => {
  it('is 0 without the Visual Viewport API', () => {
    Object.defineProperty(window, 'visualViewport', { value: null, configurable: true });
    expect(renderHook(() => useKeyboardInset()).result.current).toBe(0);
  });

  it('follows the part of the page an on-screen keyboard covers', () => {
    const viewport = new FakeViewport();
    Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    const { result, unmount } = renderHook(() => useKeyboardInset());
    expect(result.current).toBe(0);
    act(() => {
      viewport.height = 460;
      viewport.dispatchEvent(new Event('resize'));
    });
    expect(result.current).toBe(340);
    act(() => {
      viewport.offsetTop = 40;
      viewport.dispatchEvent(new Event('scroll'));
    });
    expect(result.current).toBe(300);
    unmount();
  });
});
