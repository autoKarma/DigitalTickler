import { useEffect, useState } from 'react';

/**
 * Tiny hash router (D-036): `#/cards` etc. Hash routes work on GitHub Pages and offline
 * without server rewrites, at any base path. Unknown paths show Today.
 */
export const ROUTES = ['today', 'new', 'cards', 'box', 'settings', 'styleguide'] as const;
export type Route = (typeof ROUTES)[number];

export function routeFromHash(hash: string): Route {
  const path = hash.replace(/^#\/?/, '').replace(/\/+$/, '').toLowerCase();
  return (ROUTES as readonly string[]).includes(path) ? (path as Route) : 'today';
}

export function hrefFor(route: Route): string {
  return route === 'today' ? '#/' : `#/${route}`;
}

export function navigate(route: Route): void {
  window.location.hash = hrefFor(route);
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
