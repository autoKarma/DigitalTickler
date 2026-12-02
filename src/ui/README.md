# src/ui — design system

Reusable, presentational components (IndexCard, TabDivider, buttons, toast) and design tokens.
No app state or storage access. Colors and names come from tokens/settings, never hard-coded. Import as `@ui/...`.

Layout: `tokens/` (design tokens, palette, color math) · `theme/` (theme from settings, CSS variables, `ThemeProvider`, `useTheme`) · `motion/` (Framer Motion presets, `MotionCard`) · `icons/` · one folder per component with its CSS module and tests. See the live style guide at `#/styleguide`.
