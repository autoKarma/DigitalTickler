import { useEffect, useState } from 'react';

/**
 * Tiny hash router (D-036): `#/cards` etc. Hash routes work on GitHub Pages and offline
 * without server rewrites, at any base path. Unknown paths show Today.
 */
export const ROUTES = [
  'today',
  'new',
  'cards',
  'box',
  'settings',
  'catch-up',
  'styleguide',
] as const;
export type Route = (typeof ROUTES)[number] | 'card';

const CARD_PATH = /^card\/(.+)$/i;

function pathOf(hash: string): string {
  return hash.replace(/^#\/?/, '').replace(/\/+$/, '');
}

export function routeFromHash(hash: string): Route {
  const path = pathOf(hash);
  if (CARD_PATH.test(path)) return 'card';
  const lower = path.toLowerCase();
  return (ROUTES as readonly string[]).includes(lower) ? (lower as Route) : 'today';
}

/** The card being edited on `#/card/<id>` (the pencil, WL 7.8), or null. */
export function cardIdFromHash(hash: string): string | null {
  const match = CARD_PATH.exec(pathOf(hash));
  return match?.[1] === undefined ? null : decodeURIComponent(match[1]);
}

export function hrefFor(route: Exclude<Route, 'card'>): string {
  return route === 'today' ? '#/' : `#/${route}`;
}

export function hrefForCard(id: string): string {
  return `#/card/${encodeURIComponent(id)}`;
}

export function navigate(route: Exclude<Route, 'card'>): void {
  window.location.hash = hrefFor(route);
}

/** Goes back to the previous screen, or to Today when there is none. */
export function goBack(): void {
  if (window.history.length > 1) window.history.back();
  else navigate('today');
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => routeFromHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(routeFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', onChange);
    return () => {
      window.removeEventListener('hashchange', onChange);
    };
  }, []);
  return route;
}
