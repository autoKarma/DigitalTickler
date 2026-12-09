import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Toast, ToastRegion } from './Toast';

afterEach(() => {
  vi.useRealTimers();
});

describe('Toast', () => {
  it('shows its message', () => {
    render(<Toast message="Card filed in Monday" onDismiss={vi.fn()} />);
    expect(screen.getByText('Card filed in Monday')).toBeInTheDocument();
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

  it('shows a second action before the first, and runs only the one pressed (D-193)', async () => {
    const undo = vi.fn();
    const followUp = vi.fn();
    const onDismiss = vi.fn();
    render(
      <Toast
        message="Done"
        actionLabel="Undo"
        onAction={undo}
        secondary={{ label: 'Follow up', onAction: followUp }}
        onDismiss={onDismiss}
      />,
    );
    const names = screen.getAllByRole('button').map((b) => b.textContent || b.ariaLabel);
    expect(names).toEqual(['Follow up', 'Undo', 'Dismiss']);
    await userEvent.click(screen.getByRole('button', { name: 'Follow up' }));
    expect(followUp).toHaveBeenCalledOnce();
    expect(undo).not.toHaveBeenCalled();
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
  it('is a polite live region that is always there, so each new message is announced (D-181)', () => {
    const { rerender } = render(<ToastRegion toast={null} />);
    const region = screen.getByRole('status');
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toBeEmptyDOMElement();
    rerender(<ToastRegion toast={{ id: 1, message: 'Hello', onDismiss: vi.fn(), duration: 0 }} />);
    expect(screen.getByRole('status')).toBe(region);
    expect(region).toHaveTextContent('Hello');
  });

  it('hides a toast that is fading out from screen readers, so only the new one can be pressed', () => {
    const toast = (id: number, message: string) => ({
      id,
      message,
      actionLabel: 'Undo',
      onDismiss: vi.fn(),
      duration: 0,
    });
    const { rerender } = render(<ToastRegion toast={toast(1, 'Filed')} />);
    rerender(<ToastRegion toast={toast(2, 'Discarded')} />);
    // Both are on screen while the old one fades out; only one is offered.
    expect(screen.getAllByRole('button', { name: 'Undo', hidden: true })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Undo' })).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent('Discarded');
  });
});
