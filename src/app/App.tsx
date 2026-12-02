import { lazy, Suspense } from 'react';
import { ThemeProvider } from '@ui/theme/ThemeProvider';
import { hrefFor, useRoute } from './router';
import styles from './App.module.css';

// Loaded on demand so the style guide (and its demo-only code) never slows app start-up.
const StyleguidePage = lazy(() => import('@features/styleguide/StyleguidePage'));

export function App() {
  const route = useRoute();
  return (
    <ThemeProvider>
      {route === 'styleguide' ? (
        <Suspense fallback={null}>
          <StyleguidePage />
        </Suspense>
      ) : (
        <main className={styles.home}>
          <h1>Digital Tickler</h1>
          <p>Your index-card tickler is on its way.</p>
          <p>
            <a href={hrefFor('styleguide')}>Style guide</a>
          </p>
        </main>
      )}
    </ThemeProvider>
  );
}
