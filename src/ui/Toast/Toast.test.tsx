import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Toast, ToastRegion } from './Toast';

afterEach(() => {
  vi.useRealTimers();
});

describe('Toast', () => {
  it('announces its message politely', () => {
    render(<Toast message="Card filed in Monday" onDismiss={vi.fn()} />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Card filed in Monday');
    expect(status).toHaveAttribute('aria-live', 'polite');
  });

  it('runs its action and then closes', async () => {
    const onAction = vi.fn();
    const onDismiss = vi.fn();
    render(
      <Toast message="Card filed" actionLabel="Undo" onAction={onAction} onDismiss={onDismiss} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onAction).toHaveBeenCalledOnce();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('closes from its dismiss button', async () => {
    const onDismiss = vi.fn();
    render(<Toast message="Saved" onDismiss={onDismiss} />);
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('closes itself after its duration, unless the duration is 0', () => {
    vi.useFakeTimers();
    const auto = vi.fn();
    const sticky = vi.fn();
    render(
      <>
        <Toast message="A" onDismiss={auto} duration={3000} />
        <Toast message="B" onDismiss={sticky} duration={0} />
      </>,
    );
    act(() => {
      vi.advanceTimersByTime(2999);
    });
    expect(auto).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(auto).toHaveBeenCalledOnce();
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(sticky).not.toHaveBeenCalled();
  });
});

describe('ToastRegion', () => {
  it('shows the current toast and nothing when there is none', () => {
    const { rerender } = render(<ToastRegion toast={null} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    rerender(<ToastRegion toast={{ id: 1, message: 'Hello', onDismiss: vi.fn(), duration: 0 }} />);
    expect(screen.getByRole('status')).toHaveTextContent('Hello');
  });
});
