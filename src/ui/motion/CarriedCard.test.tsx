import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CarriedCard } from './CarriedCard';
import { FILE_DROP_MS } from './fileDrop';
import { useFileDrop } from './useFileDrop';

afterEach(() => {
  vi.useRealTimers();
});

describe('CarriedCard (11.1, D-179)', () => {
  it('shows the card it carries, lifted', () => {
    render(
      <CarriedCard>
        <span>Pay rent</span>
      </CarriedCard>,
    );
    const card = screen.getByText('Pay rent');
    expect(card).toBeInTheDocument();
    expect(card.parentElement).toHaveAttribute('data-motion-state', 'lifted');
  });
});

describe('useFileDrop', () => {
  it('keeps the folder menu showing while the dropped card slides into its folder', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useFileDrop<string>());
    expect(result.current.settling).toBeNull();
    expect(result.current.dropAnimation).toBeTypeOf('function');

    act(() => {
      result.current.dropped('nextWeek', 'Pay rent');
    });
    expect(result.current.settling).toBe('Pay rent');

    act(() => {
      vi.advanceTimersByTime(FILE_DROP_MS);
    });
    expect(result.current.settling).toBeNull();
  });

  it('closes the menu at once when the card was dropped on no folder', () => {
    const { result } = renderHook(() => useFileDrop<string>());
    act(() => {
      result.current.dropped(null, 'Pay rent');
    });
    expect(result.current.settling).toBeNull();
  });
});
