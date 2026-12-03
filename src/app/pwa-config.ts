/**
 * Web app manifest and base-path settings, shared by `vite.config.ts` and its tests.
 * Pure data: no Vite or browser imports.
 *
 * Colors come from the design tokens (D-037).
 */
import { neutrals } from '../ui/tokens/neutrals.ts';

/** Manifest fields the app needs to be installable (shape matches vite-plugin-pwa's `manifest`). */
export interface AppManifest {
  name: string;
  short_name: string;
  description: string;
  lang: string;
  start_url: string;
  scope: string;
  display: 'standalone';
  orientation: 'any';
  theme_color: string;
  background_color: string;
  icons: { src: string; sizes: string; type: string; purpose?: 'any' | 'maskable' }[];
}

export const APP_NAME = 'Digital Tickler';
/** Browser toolbar and splash screen: the "table" color the cards lie on. */
export const THEME_COLOR: string = neutrals.table;
export const BACKGROUND_COLOR: string = neutrals.table;

/**
 * Normalizes the deploy base path (e.g. `DigitalTickler` → `/DigitalTickler/`).
 * Defaults to `/` for dev, tests and the E2E preview server.
 */
export function resolveBasePath(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim().replace(/^\/+|\/+$/g, '');
  return trimmed === '' ? '/' : `/${trimmed}/`;
}

/** Builds the manifest. Paths are relative so they resolve against the deploy base path. */
export function buildManifest(): AppManifest {
  return {
    name: APP_NAME,
    short_name: 'Tickler',
    description: 'A digital index-card tickler for home and life.',
    lang: 'en',
    // '.' resolves against the manifest URL, so the same build works at any base path.
    start_url: '.',
    scope: '.',
    display: 'standalone',
    orientation: 'any',
    theme_color: THEME_COLOR,
    background_color: BACKGROUND_COLOR,
    icons: [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: 'icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
