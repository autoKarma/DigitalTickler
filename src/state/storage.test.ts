/** Keeping the data for good (D-177) through the store. */
import { describe, expect, it, vi } from 'vitest';
import { testStore } from '../test/store';

const browser = (persisted: boolean, grants: boolean) => ({
  persisted: vi.fn(() => Promise.resolve(persisted)),
  persist: vi.fn(() => Promise.resolve(grants)),
});

describe('persistent storage in the store (D-177)', () => {
  it('asks the browser to keep the data every time the app opens', async () => {
    const storage = browser(false, true);
    const { store } = await testStore({ firstRunDone: true }, undefined, storage);
    expect(store.getState().storage).toBeNull();
    await store.getState().load();
    await vi.waitFor(() => {
      expect(store.getState().storage).toBe('kept');
    });
    expect(storage.persist).toHaveBeenCalledOnce();
  });

  it('remembers a refusal, and asks again when Settings asks', async () => {
    const storage = browser(false, false);
    const { store } = await testStore({ firstRunDone: true }, undefined, storage);
    await store.getState().load();
    await vi.waitFor(() => {
      expect(store.getState().storage).toBe('notKept');
    });
    storage.persist.mockResolvedValue(true);
    expect(await store.getState().keepStorage()).toBe('kept');
    expect(store.getState().storage).toBe('kept');
  });

  it('reports a browser without persistent storage as unsupported', async () => {
    const { store } = await testStore({ firstRunDone: true });
    await store.getState().load();
    await vi.waitFor(() => {
      expect(store.getState().storage).toBe('unsupported');
    });
  });
});
