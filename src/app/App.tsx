import { lazy, Suspense, useEffect, useMemo, useState, type ComponentType } from 'react';
import { FirstRunPage } from '@features/firstRun/FirstRunPage';
import { HeadStartPage } from '@features/firstRun/HeadStartPage';
import { formatDay, importErrorText } from '@features/settings/backupWording';
import TodayPage from '@features/today/TodayPage';
import { StoreProvider, themeSettings, useAppStore, type AppStore } from '@state/index';
import { ThemeProvider } from '@ui/theme/ThemeProvider';
import { createDefaultStore } from './defaultStore';
import { ErrorBoundary } from './ErrorBoundary';
import { useHash, useRoute, type Route } from './router';
import { useDayRefresh } from './useDayRefresh';
import { useScreenFocus } from './useScreenFocus';
import { StoreToast } from './shell/StoreToast';
import { ProjectCelebration } from '@features/projects/ProjectCelebration';
import { TopBar } from './shell/TopBar';
import styles from './App.module.css';

// Screens other than Today load on demand, so they never slow app start-up.
const StyleguidePage = lazy(() => import('@features/styleguide/StyleguidePage'));
const PAGES: Record<Exclude<Route, 'styleguide'>, ComponentType> = {
  today: TodayPage,
  new: lazy(() => import('@features/cardEditor/CardEditorPage')),
  card: lazy(() => import('@features/cardEditor/EditCardPage')),
  steps: lazy(() => import('@features/hardToStart/StepsPage')),
  routine: lazy(() => import('@features/routines/RoutinePage')),
  cards: lazy(() => import('@features/cardsZones/CardsZonesPage')),
  'cards/all': lazy(() => import('@features/cards/CardsPage')),
  zones: lazy(() => import('@features/zones/ZonesPage')),
  zone: lazy(() => import('@features/zones/ZonePage')),
  'zone-review': lazy(() => import('@features/zones/ZoneReviewPage')),
  box: lazy(() => import('@features/cardBox/CardBoxPage')),
  folder: lazy(() => import('@features/cardBox/FolderPage')),
  settings: lazy(() => import('@features/settings/SettingsPage')),
  'catch-up': lazy(() => import('@features/catchUp/CatchUpPage')),
  review: lazy(() => import('@features/review/ReviewPage')),
};

export interface AppProps {
  /** Tests pass a store backed by an in-memory database. */
  store?: AppStore;
}

export function App({ store }: AppProps) {
  const [appStore] = useState(() => store ?? createDefaultStore());
  useEffect(() => {
    void appStore.getState().load();
  }, [appStore]);
  useDayRefresh(appStore);
  return (
    <StoreProvider store={appStore}>
      <ErrorBoundary>
        <Themed />
      </ErrorBoundary>
    </StoreProvider>
  );
}

function Themed() {
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const theme = useMemo(() => themeSettings(settings, categories), [settings, categories]);
  return (
    <ThemeProvider settings={theme}>
      <Screens />
    </ThemeProvider>
  );
}

function Screens() {
  const route = useRoute();
  const hash = useHash();
  const status = useAppStore((s) => s.status);
  const error = useAppStore((s) => s.error);
  const firstRunDone = useAppStore((s) => s.settings.firstRunDone);
  const finishFirstRun = useAppStore((s) => s.finishFirstRun);
  const importData = useAppStore((s) => s.importData);
  const showToast = useAppStore((s) => s.showToast);
  /** Just through the layout chooser: offer the starter packs once (D-187). */
  const [headStart, setHeadStart] = useState(false);
  // Another screen: focus its heading (D-181). The key changes with the card or folder too.
  useScreenFocus(route === 'card' || route === 'folder' || route.startsWith('zone') ? hash : route);

  /** Restores a backup from the welcome screen (D-177): the reason it couldn't, or null. */
  const restore = async (text: string) => {
    const outcome = await importData(text);
    if (!outcome.ok) return importErrorText(outcome.error);
    const from = outcome.exportedAt ? ` from the ${formatDay(outcome.exportedAt)} backup` : '';
    showToast({
      message: `Restored ${String(outcome.cards)} ${outcome.cards === 1 ? 'card' : 'cards'}${from}.`,
    });
    return null;
  };

  if (route === 'styleguide') {
    return (
      <Suspense fallback={null}>
        <StyleguidePage />
      </Suspense>
    );
  }
  if (status === 'error') {
    return (
      <main className={styles.message}>
        <h1>Digital Tickler</h1>
        <p role="alert">Your cards couldn’t be opened. Please reload the app.</p>
        {error !== null && <p className={styles.detail}>{error}</p>}
      </main>
    );
  }
  if (status !== 'ready') {
    return (
      <main className={styles.message} aria-busy="true">
        <h1>Digital Tickler</h1>
        <p role="status">Opening your card box…</p>
      </main>
    );
  }
  if (!firstRunDone) {
    return (
      <FirstRunPage
        onChoose={async (mode) => {
          // Set first, so Today never shows in between.
          setHeadStart(true);
          try {
            await finishFirstRun(mode);
          } catch (error) {
            setHeadStart(false);
            throw error;
          }
        }}
        onRestore={restore}
      />
    );
  }
  if (headStart) {
    return (
      <>
        <HeadStartPage
          onDone={() => {
            setHeadStart(false);
          }}
        />
        <StoreToast />
      </>
    );
  }

  const Current = PAGES[route];
  const screenKey =
    route === 'card' ||
    route === 'steps' ||
    route === 'routine' ||
    route === 'folder' ||
    route === 'zone' ||
    route === 'zone-review'
      ? hash
      : route;
  return (
    <div className={styles.shell}>
      <TopBar route={route} />
      {/* The top bar stays usable; going to another screen tries again. */}
      <ErrorBoundary resetKey={hash}>
        <Suspense fallback={null}>
          <Current key={screenKey} />
        </Suspense>
      </ErrorBoundary>
      <ProjectCelebration />
      <StoreToast />
    </div>
  );
}
