import { describe, expect, it } from 'vitest';
import { buildManifest, resolveBasePath } from './pwa-config';

describe('resolveBasePath', () => {
  it.each([
    [undefined, '/'],
    ['', '/'],
    ['  ', '/'],
    ['/', '/'],
    ['DigitalTickler', '/DigitalTickler/'],
    ['/DigitalTickler', '/DigitalTickler/'],
    ['/DigitalTickler/', '/DigitalTickler/'],
    ['//nested/path//', '/nested/path/'],
  ])('turns %j into %j', (raw, expected) => {
    expect(resolveBasePath(raw)).toBe(expected);
  });
});

describe('buildManifest', () => {
  const manifest = buildManifest();

  it('names the app and opens standalone', () => {
    expect(manifest.name).toBe('Digital Tickler');
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
    expect(manifest.display).toBe('standalone');
  });

  it('uses relative start URL and scope so any base path works', () => {
    expect(manifest.start_url).toBe('.');
    expect(manifest.scope).toBe('.');
    for (const icon of manifest.icons) expect(icon.src).not.toMatch(/^\//);
  });

  it('has valid hex theme and background colors', () => {
    expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('includes the 192px, 512px and maskable icons installability needs', () => {
    const keys = manifest.icons.map((icon) => `${icon.sizes}:${icon.purpose ?? 'any'}`);
    expect(keys).toEqual(
      expect.arrayContaining(['192x192:any', '512x512:any', '512x512:maskable']),
    );
  });
});

describe('install colors', () => {
  it('come from the design tokens', async () => {
    const { neutrals } = await import('@ui/tokens/palette');
    const manifest = buildManifest();
    expect(manifest.theme_color).toBe(neutrals.table);
    expect(manifest.background_color).toBe(neutrals.table);
  });
});
