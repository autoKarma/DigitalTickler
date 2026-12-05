import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MetricsStrip, type StripCellState, type StripGrid } from './MetricsStrip';

function grid(states: StripCellState[]): StripGrid {
  const completed = states.filter((s) => s === 'completed').length;
  const skipped = states.filter((s) => s === 'skipped' || s === 'skippedForNow').length;
  return {
    type: 'grid',
    cells: states.map((state) => ({ state })),
    completed,
    skipped,
    tracked: completed + skipped,
  };
}

const squares = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-state]')].map((el) => el.getAttribute('data-state'));

afterEach(() => vi.restoreAllMocks());

describe('MetricsStrip', () => {
  it('shows a square per day and completed over tracked', () => {
    const { container } = render(
      <MetricsStrip
        metrics={grid(['completed', 'skipped', 'blank', 'completed', 'today'])}
        periodLabel="this month"
      />,
    );
    expect(squares(container)).toEqual(['completed', 'skipped', 'blank', 'completed', 'today']);
    expect(screen.getByText('2/3')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '2 done, 1 skipped, this month' })).toBeInTheDocument();
  });

  it('draws a skip that is only for now as its own square, counted as a skip (D-132)', () => {
    const { container } = render(
      <MetricsStrip metrics={grid(['completed', 'skippedForNow'])} periodLabel="this month" />,
    );
    expect(squares(container)).toEqual(['completed', 'skippedForNow']);
    expect(screen.getByRole('img', { name: '1 done, 1 skipped, this month' })).toBeInTheDocument();
  });

  it('shades a partly done day by its share, dashed while today is still open (D-110)', () => {
    const { container } = render(
      <MetricsStrip
        metrics={{
          type: 'grid',
          cells: [
            { state: 'completed' },
            { state: 'partial', fraction: 0.5 },
            { state: 'partial', fraction: 0.25, open: true },
          ],
          completed: 4,
          skipped: 2,
          tracked: 6,
        }}
      />,
    );
    const cells = [...container.querySelectorAll<HTMLElement>('[data-state]')];
    expect(cells.map((c) => c.style.getPropertyValue('--fill'))).toEqual(['', '50%', '25%']);
    expect(cells.map((c) => c.hasAttribute('data-open'))).toEqual([false, false, true]);
  });

  it('shows a dash until a day is marked', () => {
    render(<MetricsStrip metrics={grid(['blank', 'today'])} />);
    expect(screen.getByText('–')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '0 done, 0 skipped' })).toBeInTheDocument();
  });

  it('shows a whole percentage when asked', () => {
    render(
      <MetricsStrip metrics={grid(['completed', 'completed', 'skipped'])} display="percent" />,
    );
    expect(screen.getByText('67%')).toBeInTheDocument();
    expect(screen.queryByText('2/3')).not.toBeInTheDocument();
  });

  it('shows a dash as a percentage too until a day is marked', () => {
    render(<MetricsStrip metrics={grid(['today'])} display="percent" />);
    expect(screen.getByText('–')).toBeInTheDocument();
  });

  it("uses the settings' colors when set", () => {
    render(
      <MetricsStrip metrics={grid(['completed'])} completeColor="#aa0000" skipColor="#cccccc" />,
    );
    const strip = screen.getByRole('img');
    expect(strip.style.getPropertyValue('--strip-complete')).toBe('#aa0000');
    expect(strip.style.getPropertyValue('--strip-skip')).toBe('#cccccc');
  });

  it("falls back to the card's shades without colors", () => {
    render(<MetricsStrip metrics={grid(['completed'])} completeColor={null} />);
    expect(screen.getByRole('img').style.getPropertyValue('--strip-complete')).toBe('');
  });

  it('shows only the latest squares that fit in two rows', () => {
    // jsdom has no CSS gap: 4 squares of 6px fit in a 24px row, so 8 in two rows.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(24);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 6,
    } as DOMRect);
    const states: StripCellState[] = [
      ...Array<StripCellState>(10).fill('skipped'),
      ...Array<StripCellState>(7).fill('completed'),
      'today',
    ];
    const { container } = render(<MetricsStrip metrics={grid(states)} />);
    expect(squares(container)).toEqual([...Array<string>(7).fill('completed'), 'today']);
    // The numbers still cover the whole period.
    expect(screen.getByText('7/17')).toBeInTheDocument();
  });

  it('counts the skips of a one-time card', () => {
    render(<MetricsStrip metrics={{ type: 'skips', skipped: 2 }} />);
    expect(screen.getByText('Skipped 2×')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Skipped 2 times' })).toBeInTheDocument();
  });

  it('says "1 time" for a single skip', () => {
    render(<MetricsStrip metrics={{ type: 'skips', skipped: 1 }} />);
    expect(screen.getByRole('img', { name: 'Skipped 1 time' })).toBeInTheDocument();
  });

  it('shows nothing for a one-time card never skipped', () => {
    const { container } = render(<MetricsStrip metrics={{ type: 'skips', skipped: 0 }} />);
    expect(container).toBeEmptyDOMElement();
  });
});
