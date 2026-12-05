import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CardColorPicker } from './CardColorPicker';

describe('CardColorPicker (part 7.2d)', () => {
  it('offers the type’s color and 36 named chips; the card’s color is checked', () => {
    render(<CardColorPicker legend="Color" value="#cdeee2" onChange={vi.fn()} />);
    expect(screen.getByRole('group', { name: 'Color' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(37);
    expect(screen.getByRole('radio', { name: 'Seafoam' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Type’s color' })).not.toBeChecked();
  });

  it('null checks the type’s color; mixed (undefined) checks nothing', () => {
    const { rerender } = render(
      <CardColorPicker legend="Color" value={null} typeColor="#fbf0b9" onChange={vi.fn()} />,
    );
    expect(screen.getByRole('radio', { name: 'Type’s color' })).toBeChecked();
    rerender(<CardColorPicker legend="Color" value={undefined} onChange={vi.fn()} />);
    expect(screen.getAllByRole('radio').filter((r) => (r as HTMLInputElement).checked)).toEqual([]);
  });

  it('reports the chip tapped, or null for the type’s color', async () => {
    const onChange = vi.fn();
    render(<CardColorPicker legend="Color" value="#cdeee2" onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Indigo' }));
    expect(onChange).toHaveBeenLastCalledWith('#5359b8');
    await userEvent.click(screen.getByRole('radio', { name: 'Type’s color' }));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('names the first chip, or leaves it out (part 7.3b)', () => {
    const { rerender } = render(
      <CardColorPicker legend="Color" value={null} defaultLabel="Default" onChange={vi.fn()} />,
    );
    expect(screen.getByRole('radio', { name: 'Default' })).toBeChecked();
    rerender(<CardColorPicker legend="Color" value="#cdeee2" noDefault onChange={vi.fn()} />);
    expect(screen.queryByRole('radio', { name: 'Default' })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Type’s color' })).toBeNull();
    expect(screen.getAllByRole('radio')).toHaveLength(36);
  });
});
