import { describe, expect, it } from 'vitest';
import { swipeDismisses } from './swipe';

describe('swipeDismisses (13.2, D-196)', () => {
  it('closes a toast swiped far enough either way: 60 px, or 30% of a wide toast', () => {
    expect(swipeDismisses(60, 0, 150)).toBe(true);
    expect(swipeDismisses(-60, 0, 150)).toBe(true);
    expect(swipeDismisses(59, 0, 150)).toBe(false);
    expect(swipeDismisses(100, 0, 360)).toBe(false);
    expect(swipeDismisses(108, 0, 360)).toBe(true);
    expect(swipeDismisses(-108, 0, 360)).toBe(true);
  });

  it('closes a toast flicked quickly the same way, past a short distance', () => {
    expect(swipeDismisses(25, 800, 360)).toBe(true);
    expect(swipeDismisses(-25, -800, 360)).toBe(true);
    expect(swipeDismisses(10, 800, 360)).toBe(false);
    expect(swipeDismisses(25, 400, 360)).toBe(false);
  });

  it('springs back from a flick that turned around', () => {
    expect(swipeDismisses(40, -900, 360)).toBe(false);
  });

  it('springs back from no movement', () => {
    expect(swipeDismisses(0, 0, 360)).toBe(false);
  });
});
