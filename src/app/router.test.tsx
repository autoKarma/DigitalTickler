import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  cardIdFromHash,
  hrefForRoutine,
  routineIdFromHash,
  folderIdFromHash,
  hrefForFolder,
  hrefFor,
  hrefForCard,
  hrefForCardAsProject,
  hrefForSteps,
  opensAsProject,
  navigate,
  ROUTES,
  routeFromHash,
  hrefForSettingsSection,
  settingsSectionFromHash,
  hrefForZone,
  hrefForZoneReview,
  zoneReviewIdFromHash,
  NEW_ZONE,
  zoneIdFromHash,
  useHash,
  useRoute,
} from './router';

afterEach(() => {
  window.location.hash = '';
});

describe('routeFromHash', () => {
  it.each([
    ['', 'today'],
    ['#', 'today'],
    ['#/', 'today'],
    ['#/styleguide', 'styleguide'],
    ['#styleguide', 'styleguide'],
    ['#/StyleGuide/', 'styleguide'],
    ['#/cards', 'cards'],
    ['#/cards/all', 'cards/all'],
    ['#/Cards/All/', 'cards/all'],
    ['#/zones', 'zones'],
    ['#/new', 'new'],
    ['#/box', 'box'],
    ['#/settings/', 'settings'],
    ['#/today', 'today'],
    ['#/nope', 'today'],
  ])('%s → %s', (hash, route) => {
    expect(routeFromHash(hash)).toBe(route);
  });

  it('routes #/zone/<id> to a zone’s page, and #/zone/new to a new one (part 8.2)', () => {
    expect(routeFromHash(hrefForZone('z 1'))).toBe('zone');
    expect(zoneIdFromHash(hrefForZone('z 1/x'))).toBe('z 1/x');
    expect(zoneIdFromHash(hrefForZone(NEW_ZONE))).toBe('new');
    expect(zoneIdFromHash('#/zones')).toBeNull();
    expect(routeFromHash('#/zone')).toBe('today');
  });

  it('routes #/zone/<id>/review to the review of a zone’s new cards (part 8.3)', () => {
    expect(routeFromHash(hrefForZoneReview('z 1/x'))).toBe('zone-review');
    expect(zoneReviewIdFromHash(hrefForZoneReview('z 1/x'))).toBe('z 1/x');
    expect(zoneIdFromHash(hrefForZoneReview('z1'))).toBeNull();
    expect(zoneReviewIdFromHash(hrefForZone('z1'))).toBeNull();
  });

  it('routes #/routine/<id> to the routine screen', () => {
    expect(routeFromHash(hrefForRoutine('r 1'))).toBe('routine');
    expect(routineIdFromHash(hrefForRoutine('r 1/x'))).toBe('r 1/x');
    expect(routineIdFromHash('#/routine/')).toBeNull();
    expect(routeFromHash('#/routine')).toBe('today');
  });

  it('routes #/box/<tab> to an opened folder, and #/box to the card box (part 6.4)', () => {
    expect(routeFromHash(hrefForFolder('someday'))).toBe('folder');
    expect(folderIdFromHash(hrefForFolder('someday'))).toBe('someday');
    expect(folderIdFromHash('#/box')).toBeNull();
    expect(routeFromHash('#/box')).toBe('box');
    expect(routeFromHash('#/box/')).toBe('box');
  });

  it('routes #/card/<id> to the card editor, keeping the id as written', () => {
    expect(routeFromHash('#/card/AbC-1')).toBe('card');
    expect(cardIdFromHash('#/card/AbC-1')).toBe('AbC-1');
    expect(cardIdFromHash(hrefForCard('a b/c'))).toBe('a b/c');
    expect(routeFromHash(hrefForCard('x'))).toBe('card');
    expect(cardIdFromHash('#/card/')).toBeNull();
    expect(routeFromHash('#/card')).toBe('today');
    expect(cardIdFromHash('#/cards')).toBeNull();
  });

  it('routes #/card/<id>/project to the editor as a project, and #/card/<id>/steps to the steps (part 9.3)', () => {
    expect(routeFromHash(hrefForCardAsProject('a b/c'))).toBe('card');
    expect(cardIdFromHash(hrefForCardAsProject('a b/c'))).toBe('a b/c');
    expect(opensAsProject(hrefForCardAsProject('x'))).toBe(true);
    expect(opensAsProject(hrefForCard('x'))).toBe(false);
    expect(routeFromHash(hrefForSteps('a b/c'))).toBe('steps');
    expect(cardIdFromHash(hrefForSteps('a b/c'))).toBe('a b/c');
  });

  it('routes #/settings/<section> to Settings, naming the section (part 9.4)', () => {
    expect(routeFromHash(hrefForSettingsSection('nudges'))).toBe('settings');
    expect(settingsSectionFromHash('#/settings/Nudges')).toBe('nudges');
    expect(settingsSectionFromHash('#/settings')).toBeNull();
    expect(settingsSectionFromHash('#/cards')).toBeNull();
  });

  it('builds links that route back to the same place', () => {
    for (const route of ROUTES) expect(routeFromHash(hrefFor(route))).toBe(route);
    expect(hrefFor('today')).toBe('#/');
  });
});

describe('useRoute', () => {
  it('follows hash changes', () => {
    const { result } = renderHook(() => useRoute());
    expect(result.current).toBe('today');
    act(() => {
      window.location.hash = '#/styleguide';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(result.current).toBe('styleguide');
  });

  it('follows navigate()', () => {
    const { result } = renderHook(() => useRoute());
    act(() => {
      navigate('settings');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(result.current).toBe('settings');
  });
});

describe('useHash', () => {
  it('follows the whole address, also from one card to another', () => {
    window.location.hash = hrefForCard('a');
    const { result } = renderHook(() => useHash());
    expect(result.current).toBe('#/card/a');
    act(() => {
      window.location.hash = hrefForCard('b');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(result.current).toBe('#/card/b');
  });
});
