import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FirstRunPage } from './FirstRunPage';

describe('FirstRunPage', () => {
  it('offers the three layouts, with Days + Seasons chosen and all three available (10.2b)', () => {
    render(<FirstRunPage onChoose={vi.fn()} />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Welcome to Digital Tickler' }),
    ).toBeVisible();
    const group = screen.getByRole('group', { name: 'Card box layout' });
    expect(group).toBeVisible();
    expect(screen.getByRole('radio', { name: /Days \+ Seasons/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Classic tickler/ })).toBeEnabled();
    expect(screen.getByRole('radio', { name: /Daily \/ Weekly \/ Monthly/ })).toBeEnabled();
    expect(screen.queryByText('Coming soon')).not.toBeInTheDocument();
  });

  it('orders the layouts from the simplest to the most detailed, and says so', () => {
    render(<FirstRunPage onChoose={vi.fn()} />);
    const names = screen.getAllByRole('radio').map((radio) => radio.closest('label')?.textContent);
    expect(names).toEqual([
      expect.stringMatching(/^Daily \/ Weekly \/ Monthly\(simplest\)/),
      expect.stringMatching(/^Days \+ Seasons\(balanced\)/),
      expect.stringMatching(/^Classic tickler\(most detailed\)/),
    ]);
    expect(screen.getByText(/run from the simplest to the most detailed/)).toBeVisible();
    expect(screen.getByText('You can always switch later.')).toBeVisible();
  });

  it('shows a sample box for each layout with 3, 15 and 43 dividers', () => {
    const { container } = render(<FirstRunPage onChoose={vi.fn()} />);
    const samples = [...container.querySelectorAll('[aria-hidden="true"][data-tabs]')];
    expect(samples.map((sample) => sample.querySelectorAll('[data-tab]').length)).toEqual([
      3, 15, 43,
    ]);
    const colors = (index: number) =>
      [...(samples[index]?.querySelectorAll('[data-tab]') ?? [])].map((tab) =>
        tab.getAttribute('data-tab'),
      );
    expect(colors(0)).toEqual(['monthly', 'weekly', 'daily']);
    expect(colors(1)).not.toContain('archive');
    expect(colors(2)).toContain('d31');
  });

  it('starts with the chosen layout', async () => {
    const onChoose = vi.fn(() => Promise.resolve());
    render(<FirstRunPage onChoose={onChoose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(onChoose).toHaveBeenCalledWith('daysSeasons');
  });

  it('starts with Classic tickler when it is chosen (10.1)', async () => {
    const onChoose = vi.fn(() => Promise.resolve());
    render(<FirstRunPage onChoose={onChoose} />);
    await userEvent.click(screen.getByText('Classic tickler'));
    expect(screen.getByRole('radio', { name: /Classic tickler/ })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(onChoose).toHaveBeenCalledWith('classic');
  });

  it('starts with Daily / Weekly / Monthly when it is chosen (10.2b)', async () => {
    const onChoose = vi.fn(() => Promise.resolve());
    render(<FirstRunPage onChoose={onChoose} />);
    await userEvent.click(screen.getByText('Daily / Weekly / Monthly'));
    expect(screen.getByRole('radio', { name: /Daily \/ Weekly \/ Monthly/ })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(onChoose).toHaveBeenCalledWith('broad');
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

  it('offers to restore a backup, and says why one could not be (D-177)', async () => {
    const onRestore = vi.fn((text: string) =>
      Promise.resolve(text === 'good' ? null : 'This file isn’t a Digital Tickler backup.'),
    );
    render(<FirstRunPage onChoose={vi.fn()} onRestore={onRestore} />);
    expect(screen.getByText('Have a backup from before?')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Restore from a backup…' })).toBeEnabled();

    const input = screen.getByLabelText('Backup file');
    await userEvent.upload(input, new File(['bad'], 'bad.json', { type: 'application/json' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This file isn’t a Digital Tickler backup.',
    );
    await userEvent.upload(input, new File(['good'], 'b.json', { type: 'application/json' }));
    await vi.waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
    expect(onRestore).toHaveBeenLastCalledWith('good');
  });

  it('offers no restore without a way to restore', () => {
    render(<FirstRunPage onChoose={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /Restore/ })).not.toBeInTheDocument();
  });
});
