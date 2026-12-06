import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';

function Broken(): never {
  throw new TypeError('Cannot read properties of undefined');
}

// jsdom reports errors thrown while rendering; React's boundary handles them here.
const quiet = (event: ErrorEvent) => {
  event.preventDefault();
};
beforeEach(() => {
  window.addEventListener('error', quiet);
});

afterEach(() => {
  window.removeEventListener('error', quiet);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('ErrorBoundary', () => {
  it('shows what went wrong instead of a blank screen, with Reload and the error message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Something went wrong' })).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent('Your cards are safe.');
    expect(screen.getByText('Cannot read properties of undefined')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Reload' }));
    expect(reload).toHaveBeenCalled();
  });

  it('shows the screen when nothing goes wrong, and tries again when the screen changes', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { rerender } = render(
      <ErrorBoundary resetKey="#/a">
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Something went wrong')).toBeVisible();
    rerender(
      <ErrorBoundary resetKey="#/b">
        <p>Today</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('Today')).toBeVisible();
    expect(screen.queryByText('Something went wrong')).toBeNull();
  });
});
