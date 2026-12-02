import { useLayoutEffect, useMemo, type ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { createTheme, themeCssVars, type ThemeSettings } from './theme';
import { ThemeContext } from './useTheme';

export interface ThemeProviderProps {
  settings?: ThemeSettings;
  children: ReactNode;
}

/**
 * Builds the theme from settings, publishes it as CSS custom properties on the document root
 * (so portals and the page background see them too) and through `useTheme()`.
 * Also tells Framer Motion to follow the user's reduced-motion preference.
 */
export function ThemeProvider({ settings, children }: ThemeProviderProps) {
  const theme = useMemo(() => createTheme(settings), [settings]);

  useLayoutEffect(() => {
    const root = document.documentElement.style;
    const vars = themeCssVars(theme);
    for (const [name, value] of Object.entries(vars)) {
      root.setProperty(name, value);
    }
  }, [theme]);

  return (
    <ThemeContext.Provider value={theme}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </ThemeContext.Provider>
  );
}
