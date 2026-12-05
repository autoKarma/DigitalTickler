/** A card's own color in the editor (part 7.2d, D-141). */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { createCard, type Card } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import EditCardPage from './EditCardPage';

afterEach(() => {
  window.location.hash = '';
});

async function setup(card: Partial<Card> = {}) {
  const { store, repos } = await testStore({ firstRunDone: true });
  const saved = createCard(
    { categoryId: 'idea', title: 'Learn pottery', status: 'active', tabId: 'someday', ...card },
    testCtx(),
  );
  await repos.cards.save(saved);
  await store.getState().load();
  window.location.hash = `#/card/${saved.id}`;
  render(
    <StoreProvider store={store}>
      <EditCardPage />
    </StoreProvider>,
  );
  return { repos, card: saved };
}

const face = () => screen.getByRole('article', { name: /Learn pottery/ });
const paper = () => face().style.getPropertyValue('--swatch-paper');

describe('the card’s color in the editor', () => {
  it('folded away until tapped; a chip paints the card, and Save keeps it', async () => {
    const { repos, card } = await setup();
    const toggle = screen.getByRole('button', { name: /Color: Type’s color/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('radio', { name: 'Seafoam' })).not.toBeInTheDocument();
    expect(paper()).toBe('#fbf0b9');

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('radio', { name: 'Type’s color' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Seafoam' }));
    expect(paper()).toBe('#cdeee2');
    expect(screen.getByRole('button', { name: /Color: Seafoam/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      expect((await repos.cards.get(card.id))?.color).toBe('#cdeee2');
    });
  });

  it('Type’s color takes the card’s own color away', async () => {
    const { repos, card } = await setup({ color: '#5359b8' });
    expect(face().style.getPropertyValue('--swatch-ink')).toBe('#ffffff');
    await userEvent.click(screen.getByRole('button', { name: /Color: Indigo/ }));
    await userEvent.click(screen.getByRole('radio', { name: 'Type’s color' }));
    expect(paper()).toBe('#fbf0b9');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      expect((await repos.cards.get(card.id))?.color).toBeNull();
    });
  });
});
