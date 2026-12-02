import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '@app/App';

describe('App', () => {
  it('shows the app name as the main heading', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Digital Tickler' })).toBeVisible();
  });

  it('renders inside a main landmark', () => {
    render(<App />);
    expect(screen.getByRole('main')).toBeInTheDocument();
  });
});

describe('App routes', () => {
  it('links to the style guide and opens it from the hash route', async () => {
    window.location.hash = '#/styleguide';
    render(<App />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Style guide' }, { timeout: 5000 }),
    ).toBeVisible();
    window.location.hash = '';
  });

  it('shows a link to the style guide on the home screen', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: 'Style guide' })).toHaveAttribute(
      'href',
      '#/styleguide',
    );
  });
});
