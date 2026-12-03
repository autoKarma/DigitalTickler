import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FirstRunPage } from './FirstRunPage';

describe('FirstRunPage', () => {
  it('offers the three layouts, with Days + Seasons chosen and the others coming soon', () => {
    render(<FirstRunPage onChoose={vi.fn()} />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Welcome to Digital Tickler' }),
    ).toBeVisible();
    const group = screen.getByRole('group', { name: 'Card box layout' });
    expect(group).toBeVisible();
    expect(screen.getByRole('radio', { name: /Days \+ Seasons/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Classic tickler/ })).toBeDisabled();
    expect(screen.getByRole('radio', { name: /Daily \/ Weekly \/ Monthly/ })).toBeDisabled();
    expect(screen.getAllByText('Coming soon')).toHaveLength(2);
  });

  it('starts with the chosen layout', async () => {
    const onChoose = vi.fn(() => Promise.resolve());
    render(<FirstRunPage onChoose={onChoose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(onChoose).toHaveBeenCalledWith('daysSeasons');
  });

  it('ignores clicks on layouts that are not available yet', async () => {
    const onChoose = vi.fn(() => Promise.resolve());
    render(<FirstRunPage onChoose={onChoose} />);
    await userEvent.click(screen.getByText('Classic tickler'));
    expect(screen.getByRole('radio', { name: /Days \+ Seasons/ })).toBeChecked();
  });

  it('says so when the choice cannot be saved, and lets the user try again', async () => {
    const onChoose = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('quota'))
      .mockResolvedValueOnce();
    render(<FirstRunPage onChoose={onChoose} />);
    const start = screen.getByRole('button', { name: 'Start' });
    await userEvent.click(start);
    expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t be saved');
    expect(start).toBeEnabled();
    await userEvent.click(start);
    expect(onChoose).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
