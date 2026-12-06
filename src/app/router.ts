import { useEffect, useState } from 'react';

/**
 * Tiny hash router (D-036): `#/cards` etc. Hash routes work on GitHub Pages and offline
 * without server rewrites, at any base path. Unknown paths show Today.
 */
export const ROUTES = [
  'today',
  'new',
  'cards',
  'cards/all',
  'zones',
  'box',
  'settings',
  'catch-up',
  'review',
  'styleguide',
] as const;
export type Route =
  (typeof ROUTES)[number] | 'card' | 'steps' | 'routine' | 'folder' | 'zone' | 'zone-review';
/** Routes with no id in them, for links and the top bar. */
export type PlainRoute = Exclude<
  Route,
  'card' | 'steps' | 'routine' | 'folder' | 'zone' | 'zone-review'
>;

const CARD_PATH = /^card\/(.+)$/i;
/** `#/card/<id>/project`: the card opened in the editor as a project (part 9.3, D-170). */
const CARD_PROJECT_PATH = /^card\/([^/]+)\/project$/i;
/** `#/card/<id>/steps`: breaking a card into a series of tasks (part 9.3, D-170). */
const CARD_STEPS_PATH = /^card\/([^/]+)\/steps$/i;
/** `#/settings/<section>`: Settings, scrolled to one section (part 9.4, D-171). */
const SETTINGS_SECTION_PATH = /^settings\/([a-z-]+)$/i;
const ROUTINE_PATH = /^routine\/(.+)$/i;
const FOLDER_PATH = /^box\/(.+)$/i;
const ZONE_PATH = /^zone\/([^/]+)$/i;
/** `#/zone/<id>/review`: the cards "Create cards" made, before File (part 8.3). */
const ZONE_REVIEW_PATH = /^zone\/([^/]+)\/review$/i;
/** `#/zone/new`: "+ New zone" (part 8.2). */
export const NEW_ZONE = 'new';

function pathOf(hash: string): string {
  return hash.replace(/^#\/?/, '').replace(/\/+$/, '');
}

export function routeFromHash(hash: string): Route {
  const path = pathOf(hash);
  if (CARD_STEPS_PATH.test(path)) return 'steps';
  if (CARD_PATH.test(path)) return 'card';
  if (SETTINGS_SECTION_PATH.test(path)) return 'settings';
  if (ROUTINE_PATH.test(path)) return 'routine';
  if (FOLDER_PATH.test(path)) return 'folder';
  if (ZONE_PATH.test(path)) return 'zone';
  if (ZONE_REVIEW_PATH.test(path)) return 'zone-review';
  const lower = path.toLowerCase();
  return (ROUTES as readonly string[]).includes(lower) ? (lower as Route) : 'today';
}

/** The card being edited on `#/card/<id>` (the pencil, WL 7.8), or null. */
export function cardIdFromHash(hash: string): string | null {
  const path = pathOf(hash);
  const match = CARD_PROJECT_PATH.exec(path) ?? CARD_STEPS_PATH.exec(path) ?? CARD_PATH.exec(path);
  return match?.[1] === undefined ? null : decodeURIComponent(match[1]);
}

/** The routine being managed on `#/routine/<id>` (part 5.2b), or null. */
export function routineIdFromHash(hash: string): string | null {
  const match = ROUTINE_PATH.exec(pathOf(hash));
  return match?.[1] === undefined ? null : decodeURIComponent(match[1]);
}

/** The folder opened from the card box on `#/box/<tab id>` (part 6.4), or null. */
export function folderIdFromHash(hash: string): string | null {
  const match = FOLDER_PATH.exec(pathOf(hash));
  return match?.[1] === undefined ? null : decodeURIComponent(match[1]);
}

/** The zone open on `#/zone/<id>` (part 8.2), `NEW_ZONE` for a new one, or null. */
export function zoneIdFromHash(hash: string): string | null {
  const match = ZONE_PATH.exec(pathOf(hash));
  return match?.[1] === undefined ? null : decodeURIComponent(match[1]);
}

/** The zone whose new cards are reviewed on `#/zone/<id>/review` (part 8.3), or null. */
export function zoneReviewIdFromHash(hash: string): string | null {
  const match = ZONE_REVIEW_PATH.exec(pathOf(hash));
  return match?.[1] === undefined ? null : decodeURIComponent(match[1]);
}

/** The Settings section named on `#/settings/<section>` (lower case), or null. */
export function settingsSectionFromHash(hash: string): string | null {
  const match = SETTINGS_SECTION_PATH.exec(pathOf(hash));
  return match?.[1] === undefined ? null : match[1].toLowerCase();
}

export function hrefForSettingsSection(section: string): string {
  return `#/settings/${section}`;
}

/** Whether `#/card/<id>/project` asks the editor to open the card as a project (D-170). */
export function opensAsProject(hash: string): boolean {
  return CARD_PROJECT_PATH.test(pathOf(hash));
}

export function hrefForCardAsProject(id: string): string {
  return `#/card/${encodeURIComponent(id)}/project`;
}

export function hrefForSteps(id: string): string {
  return `#/card/${encodeURIComponent(id)}/steps`;
}

export function hrefForZoneReview(id: string): string {
  return `#/zone/${encodeURIComponent(id)}/review`;
}

export function hrefForZone(id: string): string {
  return `#/zone/${encodeURIComponent(id)}`;
}

export function hrefForFolder(tabId: string): string {
  return `#/box/${encodeURIComponent(tabId)}`;
}

export function hrefForRoutine(id: string): string {
  return `#/routine/${encodeURIComponent(id)}`;
}

export function hrefFor(route: PlainRoute): string {
  return route === 'today' ? '#/' : `#/${route}`;
}

export function hrefForCard(id: string): string {
  return `#/card/${encodeURIComponent(id)}`;
}

export function navigate(route: PlainRoute): void {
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

/**
 * The whole address (e.g. "#/card/abc"). Pages for one card or routine are keyed by it, so
 * going from one card to another (a project and its subtask, D-117) opens a fresh page.
 */
export function useHash(): string {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => {
      setHash(window.location.hash);
    };
    window.addEventListener('hashchange', onChange);
    return () => {
      window.removeEventListener('hashchange', onChange);
    };
  }, []);
  return hash;
}
