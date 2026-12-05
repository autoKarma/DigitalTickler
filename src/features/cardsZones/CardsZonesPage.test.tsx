import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import CardsZonesPage from './CardsZonesPage';

describe('CardsZonesPage (part 8.1, D-162)', () => {
  it('offers two halves: Cards opens the card list, Zones the zones', () => {
    render(<CardsZonesPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Cards/Zones' })).toBeVisible();
    const halves = within(screen.getByRole('navigation', { name: 'Cards or zones' })).getAllByRole(
      'link',
    );
    expect(halves.map((h) => [h.textContent, h.getAttribute('href')])).toEqual([
      ['CardsEvery card, to find and change', '#/cards/all'],
      ['ZonesLists of tasks for one area or group', '#/zones'],
    ]);
  });

  it('keeps the pictures out of what screen readers read', () => {
    render(<CardsZonesPage />);
    const zones = screen.getByRole('link', {
      name: /^Zones\s*Lists of tasks for one area or group$/,
    });
    // Twelve little cards settle into three groups of four.
    const picture = zones.querySelector('[aria-hidden="true"]');
    expect(picture?.children).toHaveLength(12);
  });
});
