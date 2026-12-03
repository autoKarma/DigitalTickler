import { render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TOAST_BOTTOM_VAR, useToastLift } from './useToastLift';

function Bar() {
  const ref = useRef<HTMLDivElement>(null);
  useToastLift(ref);
  return <div ref={ref}>File</div>;
}

const bottom = () => document.documentElement.style.getPropertyValue(TOAST_BOTTOM_VAR);

function barTopAt(top: number) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    top,
  } as DOMRect);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useToastLift', () => {
  it('puts toasts just above a bar at the bottom of the screen, and back after', () => {
    // jsdom's window is 768 px tall.
    barTopAt(window.innerHeight - 60);
    const { unmount } = render(<Bar />);
    expect(bottom()).toBe('68px');
    unmount();
    expect(bottom()).toBe('');
  });

  it('follows the bar when the page scrolls', () => {
    barTopAt(window.innerHeight - 60);
    render(<Bar />);
    barTopAt(window.innerHeight - 100);
    window.dispatchEvent(new Event('scroll'));
    expect(bottom()).toBe('108px');
  });

  it('leaves toasts in their place when the bar is higher up the page', () => {
    barTopAt(200);
    render(<Bar />);
    expect(bottom()).toBe('');
  });
});
