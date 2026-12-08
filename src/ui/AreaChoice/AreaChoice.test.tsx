import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { defaultDayPartNames } from '@domain/model';
import { AreaChoice } from './AreaChoice';

describe('AreaChoice (D-186)', () => {
  it('is a named group of the three areas, the current one checked', async () => {
    const onChange = vi.fn();
    render(
      <AreaChoice
        label="Time of day"
        names={{ ...defaultDayPartNames(), evening: 'Late' }}
        value="afternoon"
        onChange={onChange}
      />,
    );
    const group = screen.getByRole('group', { name: 'Time of day' });
    expect(group).toBeVisible();
    expect(screen.getAllByRole('radio').map((r) => r.closest('label')?.textContent)).toEqual([
      'Morning',
      'Afternoon',
      'Late',
    ]);
    expect(screen.getByRole('radio', { name: 'Afternoon' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Late' }));
    expect(onChange).toHaveBeenCalledWith('evening');
  });

  it('can keep its label for screen readers only', () => {
    render(
      <AreaChoice
        label="Time of day"
        hideLabel
        names={defaultDayPartNames()}
        value="morning"
        onChange={() => undefined}
      />,
    );
    expect(screen.getByRole('group', { name: 'Time of day' })).toBeInTheDocument();
    expect(screen.getByText('Time of day').className).toMatch(/hidden/);
  });
});
