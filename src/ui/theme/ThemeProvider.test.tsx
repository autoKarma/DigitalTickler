import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { defaultCategoryColors, neutrals } from '@ui/tokens/palette';
import { fontFamily } from '@ui/tokens/tokens';
import { ThemeProvider } from './ThemeProvider';
import { useTheme } from './useTheme';

function ShowDailyPaper() {
  return <p>{useTheme().categories.daily.paper}</p>;
}

describe('ThemeProvider', () => {
  it('publishes the tokens as CSS variables on the document root', () => {
    render(
      <ThemeProvider>
        <p>child</p>
      </ThemeProvider>,
    );
    const root = document.documentElement.style;
    expect(root.getPropertyValue('--color-table')).toBe(neutrals.table);
    expect(root.getPropertyValue('--cat-daily-paper')).toBe(defaultCategoryColors.daily);
    expect(screen.getByText('child')).toBeInTheDocument();
  });

  it('applies settings to the variables and to useTheme()', () => {
    render(
      <ThemeProvider settings={{ categoryColors: { daily: '#ffdde5' }, handwriting: true }}>
        <ShowDailyPaper />
      </ThemeProvider>,
    );
    expect(screen.getByText('#ffdde5')).toBeInTheDocument();
    expect(document.documentElement.style.getPropertyValue('--font-card')).toBe(fontFamily.hand);
  });

  it('falls back to the default theme outside a provider', () => {
    render(<ShowDailyPaper />);
    expect(screen.getByText(defaultCategoryColors.daily)).toBeInTheDocument();
  });
});
