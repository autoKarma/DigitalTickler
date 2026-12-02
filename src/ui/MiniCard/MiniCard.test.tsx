import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MiniCard } from './MiniCard';

describe('MiniCard', () => {
  it('is an image of a small card named by its title', () => {
    render(<MiniCard categoryId="daily" title="Make the bed" />);
    expect(screen.getByRole('img', { name: 'Make the bed' })).toBeVisible();
  });

  it('describes the cards stacked underneath', () => {
    render(<MiniCard categoryId="project" title="Garage" underneath={['oneTime', 'oneTime']} />);
    expect(screen.getByRole('img', { name: 'Garage, with 2 more cards' })).toBeVisible();
  });

  it('shows at most three cards underneath, however many there are', () => {
    const { container } = render(
      <MiniCard
        categoryId="daily"
        title="Morning"
        underneath={Array(7).fill('oneTime') as string[]}
      />,
    );
    expect(screen.getByRole('img', { name: 'Morning, with 7 more cards' })).toBeVisible();
    expect(container.querySelectorAll('[aria-hidden="true"][style*="--depth"]')).toHaveLength(3);
  });

  it('uses singular wording for one card underneath', () => {
    render(<MiniCard categoryId="daily" title="Routine" underneath={['oneTime']} />);
    expect(screen.getByRole('img', { name: 'Routine, with 1 more card' })).toBeVisible();
  });

  it('is a button when it can be selected', async () => {
    const onSelect = vi.fn();
    render(<MiniCard categoryId="idea" title="Bake bread" onSelect={onSelect} />);
    await userEvent.click(screen.getByRole('button', { name: 'Bake bread' }));
    expect(onSelect).toHaveBeenCalledOnce();
  });
});
