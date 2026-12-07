/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { buildManifest, resolveBasePath, THEME_COLOR } from './src/app/pwa-config.ts';

export default defineConfig({
  // GitHub Pages serves the app under /<repo>/; deploy.yml sets BASE_PATH. Everything else uses '/'.
  base: resolveBasePath(process.env.BASE_PATH),
  plugins: [
    react(),
    {
      // Keeps the <meta name="theme-color"> in index.html in step with the manifest.
      name: 'app-theme-color',
      transformIndexHtml: (html) => html.replaceAll('%APP_THEME_COLOR%', THEME_COLOR),
    },
    VitePWA({
      // Updates install silently and load on the next launch (D-027).
      registerType: 'autoUpdate',
      // Inline, so registering the service worker doesn't hold up the first paint with a
      // separate script request (11.2, D-180).
      injectRegister: 'inline',
      includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon.png'],
      manifest: buildManifest(),
      workbox: {
        // Precache the whole app shell so it opens offline after the first visit.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // Take control on the first visit and activate updates right away (plugin v2 no longer
        // sets clientsClaim for autoUpdate), so offline works without a second visit.
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
  resolve: {
    // Path aliases (@domain/*, @ui/*, …) are defined once, in tsconfig.app.json.
    tsconfigPaths: true,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/**/*.d.ts'],
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      // D-016: overall ≥ 75%, domain logic ≥ 90%.
      thresholds: {
        lines: 75,
        functions: 75,
        branches: 75,
        statements: 75,
        'src/domain/**': {
          lines: 90,
          functions: 90,
          branches: 90,
          statements: 90,
        },
      },
    },
  },
});
