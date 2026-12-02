import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { hrefFor, routeFromHash, useRoute } from './router';

afterEach(() => {
  window.location.hash = '';
});

describe('routeFromHash', () => {
  it.each([
    ['', 'home'],
    ['#', 'home'],
    ['#/', 'home'],
    ['#/styleguide', 'styleguide'],
    ['#styleguide', 'styleguide'],
    ['#/StyleGuide/', 'styleguide'],
    ['#/nope', 'home'],
  ])('%s → %s', (hash, route) => {
    expect(routeFromHash(hash)).toBe(route);
  });

  it('builds links that route back to the same place', () => {
    expect(routeFromHash(hrefFor('styleguide'))).toBe('styleguide');
    expect(routeFromHash(hrefFor('home'))).toBe('home');
  });
});

describe('useRoute', () => {
  it('follows hash changes', () => {
    const { result } = renderHook(() => useRoute());
    expect(result.current).toBe('home');
    act(() => {
      window.location.hash = '#/styleguide';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(result.current).toBe('styleguide');
  });
});
