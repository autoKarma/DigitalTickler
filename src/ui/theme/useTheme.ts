import { createContext, useContext } from 'react';
import { createTheme, type Theme } from './theme';

export const ThemeContext = createContext<Theme | null>(null);

const defaultTheme = createTheme();

/** The current theme; outside a ThemeProvider, the default theme. */
export function useTheme(): Theme {
  return useContext(ThemeContext) ?? defaultTheme;
}
