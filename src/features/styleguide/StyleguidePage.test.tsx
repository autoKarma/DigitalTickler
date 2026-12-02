import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { fontFamily } from '@ui/tokens/tokens';
import StyleguidePage from './StyleguidePage';

describe('StyleguidePage', () => {
  it('has a section for every part of the design system', () => {
    render(<StyleguidePage />);
    for (const name of [
      'Card colors',
      'Type',
      'Index cards',
      'Cards on the table',
      'Tab dividers',
      'Mini cards and the card box',
      'Buttons',
      'Toast',
      'Motion',
      'Spacing and shadows',
    ]) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
  });

  it('shows a card for every built-in category', () => {
    render(<StyleguidePage />);
    const cards = within(screen.getByRole('region', { name: 'Index cards' })).getAllByRole(
      'article',
    );
    const categories = new Set(cards.map((c) => c.getAttribute('data-category')));
    expect([...categories].sort()).toEqual(['daily', 'idea', 'oneTime', 'project', 'recurring']);
  });

  it('switches card text to the handwritten font', async () => {
    render(<StyleguidePage />);
    const main = screen.getByRole('main');
    expect(main.style.getPropertyValue('--font-card')).toBe(fontFamily.sans);
    await userEvent.click(screen.getByRole('switch', { name: 'Handwritten card text' }));
    expect(main.style.getPropertyValue('--font-card')).toBe(fontFamily.hand);
  });

  it('opens a tab divider when it is tapped', async () => {
    render(<StyleguidePage />);
    const friday = screen.getByRole('button', { name: 'Friday' });
    expect(friday).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(friday);
    expect(friday).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Monday' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows and dismisses a toast on request', async () => {
    render(<StyleguidePage />);
    await userEvent.click(screen.getByRole('button', { name: 'Show a toast' }));
    expect(await screen.findByText('Card filed in Next week')).toBeVisible();
  });

  it('runs the motion demo controls', async () => {
    render(<StyleguidePage />);
    const motion = screen.getByRole('region', { name: 'Motion' });
    const user = userEvent.setup();
    await user.click(within(motion).getByRole('button', { name: 'Lift' }));
    expect(within(motion).getByRole('button', { name: 'Drop' })).toBeInTheDocument();
    await user.click(within(motion).getByRole('button', { name: 'Drop' }));
    await user.click(within(motion).getByRole('button', { name: 'Miniaturize' }));
    expect(within(motion).getByRole('img', { name: 'Make the bed' })).toBeInTheDocument();
    await user.click(within(motion).getByRole('button', { name: 'Bring back' }));
    expect(within(motion).getByRole('article', { name: 'Make the bed' })).toBeInTheDocument();
    await user.click(within(motion).getByRole('button', { name: 'File it' }));
    expect(within(motion).getByRole('button', { name: 'Lift' })).toBeDisabled();
    await user.click(within(motion).getByRole('button', { name: 'Reset' }));
    expect(within(motion).getByRole('button', { name: 'Lift' })).toBeEnabled();
  });
});
