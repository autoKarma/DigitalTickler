import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Stepper } from './Stepper';

describe('Stepper', () => {
  it('shows the value and steps it up and down by one', async () => {
    const onChange = vi.fn();
    render(<Stepper label="Cards" value={8} min={4} max={16} unit="cards" onChange={onChange} />);
    expect(screen.getByRole('group', { name: 'Cards' })).toHaveTextContent('8 cards');
    await userEvent.click(screen.getByRole('button', { name: 'More: Cards' }));
    expect(onChange).toHaveBeenLastCalledWith(9);
    await userEvent.click(screen.getByRole('button', { name: 'Fewer: Cards' }));
    expect(onChange).toHaveBeenLastCalledWith(7);
  });

  it('stops at the ends', () => {
    const { rerender } = render(
      <Stepper label="Cards" value={4} min={4} max={16} onChange={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Fewer: Cards' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'More: Cards' })).toBeEnabled();
    rerender(<Stepper label="Cards" value={16} min={4} max={16} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'More: Cards' })).toBeDisabled();
  });

  it('brings a value from outside the range back into it', async () => {
    const onChange = vi.fn();
    render(<Stepper label="Cards" value={30} min={4} max={16} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'More: Cards' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Fewer: Cards' }));
    expect(onChange).toHaveBeenLastCalledWith(16);
  });
});
