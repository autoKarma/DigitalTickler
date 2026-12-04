import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createTheme } from '@ui/theme/theme';
import { ThemeProvider } from '@ui/theme/ThemeProvider';
import { IndexCard } from './IndexCard';

describe('IndexCard', () => {
  it('shows the category, zone, title, notes and metrics', () => {
    render(
      <IndexCard
        categoryId="daily"
        categoryLabel="Daily"
        zone="Kitchen"
        title="Empty the dishwasher"
        metrics={<span>12/14</span>}
      >
        <p>Top rack first</p>
      </IndexCard>,
    );
    const card = screen.getByRole('article', { name: 'Empty the dishwasher' });
    expect(within(card).getByText('Daily')).toBeVisible();
    expect(within(card).getByText('Kitchen')).toBeVisible();
    expect(
      within(card).getByRole('heading', { level: 3, name: 'Empty the dishwasher' }),
    ).toBeVisible();
    expect(within(card).getByText('Top rack first')).toBeVisible();
    expect(within(card).getByText('12/14')).toBeVisible();
  });

  it('can hold an editable title field, named by the title or "New card"', () => {
    const { rerender } = render(
      <IndexCard
        categoryId="oneTime"
        categoryLabel="One-time"
        title=""
        titleField={<input aria-label="Title" />}
        scrollNotes
      />,
    );
    expect(screen.getByRole('article', { name: 'New card' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Title' })).toBeVisible();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    rerender(
      <IndexCard
        categoryId="oneTime"
        categoryLabel="One-time"
        title=" Call mom "
        titleField={<input aria-label="Title" />}
      />,
    );
    expect(screen.getByRole('article', { name: 'Call mom' })).toBeVisible();
  });

  it('leaves out the zone line when there is no zone', () => {
    render(<IndexCard categoryId="idea" categoryLabel="Idea" title="Learn pottery" zone="" />);
    const card = screen.getByRole('article', { name: 'Learn pottery' });
    expect(card.textContent).toBe('IdeaLearn pottery');
  });

  it('has no pencil until the card is finished, then edits on tap', async () => {
    const onEdit = vi.fn();
    const { rerender } = render(
      <IndexCard categoryId="oneTime" categoryLabel="One-time" title="Call the plumber" />,
    );
    expect(screen.queryByRole('button', { name: /edit/i })).not.toBeInTheDocument();

    rerender(
      <IndexCard
        categoryId="oneTime"
        categoryLabel="One-time"
        title="Call the plumber"
        onEdit={onEdit}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Edit Call the plumber' }));
    expect(onEdit).toHaveBeenCalledOnce();
  });

  it('paints itself with the theme color for its category, including custom colors', () => {
    render(
      <ThemeProvider settings={{ categoryColors: { project: '#ccf0cc' } }}>
        <IndexCard categoryId="project" categoryLabel="Project" title="Repaint the fence" />
        <IndexCard categoryId="recurring" categoryLabel="Recurring" title="Change filters" />
      </ThemeProvider>,
    );
    const project = screen.getByRole('article', { name: 'Repaint the fence' });
    const recurring = screen.getByRole('article', { name: 'Change filters' });
    expect(project.style.getPropertyValue('--swatch-paper')).toBe('#ccf0cc');
    expect(recurring.style.getPropertyValue('--swatch-paper')).toBe(
      createTheme().categories.recurring.paper,
    );
  });

  it('supports other heading levels', () => {
    render(<IndexCard categoryId="daily" categoryLabel="Daily" title="Walk" headingLevel={2} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Walk' })).toBeInTheDocument();
  });
});
