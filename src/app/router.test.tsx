import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { hrefFor, navigate, ROUTES, routeFromHash, useRoute } from './router';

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
    ['#/new', 'new'],
    ['#/box', 'box'],
    ['#/settings/', 'settings'],
    ['#/today', 'today'],
    ['#/nope', 'today'],
  ])('%s → %s', (hash, route) => {
    expect(routeFromHash(hash)).toBe(route);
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
