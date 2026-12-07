import { describe, expect, it, vi } from 'vitest';
import { keepStorage, storageProtection, type StorageLike } from './storage';

const fake = (persisted: boolean, grants: boolean): Required<StorageLike> => ({
  persisted: vi.fn(() => Promise.resolve(persisted)),
  persist: vi.fn(() => Promise.resolve(grants)),
});

describe('storageProtection', () => {
  it('reports kept, not kept, or unsupported', async () => {
    expect(await storageProtection(fake(true, true))).toBe('kept');
    expect(await storageProtection(fake(false, true))).toBe('notKept');
    expect(await storageProtection(undefined)).toBe('unsupported');
    expect(await storageProtection({})).toBe('unsupported');
  });

  it('counts an error as not kept', async () => {
    const storage = { persisted: () => Promise.reject(new Error('no')) };
    expect(await storageProtection(storage)).toBe('notKept');
  });
});

describe('keepStorage', () => {
  it('asks the browser when the data is not kept yet, and reports its answer', async () => {
    const yes = fake(false, true);
    expect(await keepStorage(yes)).toBe('kept');
    expect(yes.persist).toHaveBeenCalledOnce();

    const no = fake(false, false);
    expect(await keepStorage(no)).toBe('notKept');
  });

  it('does not ask again when the data is already kept', async () => {
    const storage = fake(true, true);
    expect(await keepStorage(storage)).toBe('kept');
    expect(storage.persist).not.toHaveBeenCalled();
  });

  it('copes with browsers that lack the request, or fail it', async () => {
    expect(await keepStorage(undefined)).toBe('unsupported');
    expect(await keepStorage({ persisted: () => Promise.resolve(false) })).toBe('notKept');
    const failing = {
      persisted: () => Promise.resolve(false),
      persist: () => Promise.reject(new Error('denied')),
    };
    expect(await keepStorage(failing)).toBe('notKept');
  });
});
