import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SwatchPicker, type SwatchChoice } from './SwatchPicker';

const choices: SwatchChoice[] = [
  { id: 'default', label: 'Default' },
  { id: '#e6a3b5', label: 'Rose', color: '#e6a3b5' },
  { id: '#93b6dc', label: 'Sky', color: '#93b6dc' },
];

describe('SwatchPicker', () => {
  it('groups the choices under the legend, with the current one checked', () => {
    render(<SwatchPicker legend="Done" choices={choices} value="#93b6dc" onChange={vi.fn()} />);
    const group = screen.getByRole('group', { name: 'Done' });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Sky' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Default' })).not.toBeChecked();
    expect(screen.queryByLabelText('Custom color')).not.toBeInTheDocument();
  });

  it('reports the picked choice', async () => {
    const onChange = vi.fn();
    render(<SwatchPicker legend="Done" choices={choices} value="default" onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Rose' }));
    expect(onChange).toHaveBeenCalledWith('#e6a3b5');
  });

  it('offers a custom color and reports it', () => {
    const onChange = vi.fn();
    render(
      <SwatchPicker legend="Done" choices={choices} value="default" onChange={onChange} custom />,
    );
    const input = screen.getByLabelText('Custom color');
    expect(input.closest('label')).not.toHaveAttribute('data-selected');
    fireEvent.change(input, { target: { value: '#123456' } });
    expect(onChange).toHaveBeenCalledWith('#123456');
  });

  it('shows a custom color as selected when it is no preset', () => {
    render(
      <SwatchPicker legend="Done" choices={choices} value="#123456" onChange={vi.fn()} custom />,
    );
    const input = screen.getByLabelText<HTMLInputElement>('Custom color');
    expect(input.value).toBe('#123456');
    expect(input.closest('label')).toHaveAttribute('data-selected', 'true');
    expect(screen.getAllByRole('radio').every((r) => !(r as HTMLInputElement).checked)).toBe(true);
  });
});
