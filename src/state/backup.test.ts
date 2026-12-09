/**
 * Export and import from Settings (part 7.3c, D-067, D-156) through the store, against a
 * real schema in memory.
 */
import { describe, expect, it } from 'vitest';
import { createCard } from '@domain/model';
import { testStore } from '../test/store';

async function start() {
  const { store, repos, ctx } = await testStore({ firstRunDone: true });
  await repos.cards.save(
    createCard(
      { categoryId: 'oneTime', title: 'Pay rent', status: 'active', tabId: 'someday' },
      ctx,
    ),
  );
  await store.getState().load();
  return { store, repos, ctx, state: () => store.getState() };
}

describe('backups in the store (part 7.3c)', () => {
  it('exports everything as a dated file and remembers when', async () => {
    const { state, repos } = await start();
    expect(state().lastExported).toBeNull();
    const file = await state().exportData();
    expect(file.fileName).toBe('digital-tickler-backup-2026-12-03.json');
    const backup = JSON.parse(file.json) as { app: string; data: { cards: { title: string }[] } };
    expect(backup.app).toBe('digital-tickler');
    expect(backup.data.cards.map((c) => c.title)).toEqual(['Pay rent']);
    expect(state().lastExported).toBe('2026-12-03T12:00:00.000Z');
    expect(await repos.meta.lastExported()).toBe('2026-12-03T12:00:00.000Z');
  });

  it('an import of an older backup doesn’t offer a weekly review already finished (D-185)', async () => {
    const { state } = await start();
    const done = state().reviewDoneOn;
    expect(done).not.toBeNull();
    const { json } = await state().exportData();
    const old = JSON.parse(json) as { data: { meta: Record<string, unknown> } };
    old.data.meta = { lastOpened: '2026-12-02' };
    const result = await state().importData(JSON.stringify(old));
    expect(result.ok).toBe(true);
    expect(state().reviewDoneOn).toBe(done);
  });

  it('reads a backup before importing it', async () => {
    const { state } = await start();
    const { json } = await state().exportData();
    const read = state().readBackup(json);
    expect(read.ok && read.data.cards).toHaveLength(1);
    expect(read.ok && read.exportedAt).toBe('2026-12-03T12:00:00.000Z');
    expect(state().readBackup('{"hello":1}')).toEqual({
      ok: false,
      error: { code: 'notABackup' },
    });
  });

  it('imports a backup in place of everything, and Undo puts it all back (D-156)', async () => {
    const { state, ctx, repos } = await start();
    const { json } = await state().exportData();
    // After the export: another card and a settings change, which the import replaces.
    await repos.cards.save(
      createCard(
        { categoryId: 'idea', title: 'Learn piano', status: 'active', tabId: 'someday' },
        ctx,
      ),
    );
    await state().updateSettings({ cardsPerView: 12 });

    const outcome = await state().importData(json);
    expect(outcome).toMatchObject({ ok: true, cards: 1, exportedAt: '2026-12-03T12:00:00.000Z' });
    expect(state().cards.map((c) => c.title)).toEqual(['Pay rent']);
    expect(state().settings.cardsPerView).toBe(8);
    expect(state().status).toBe('ready');

    if (!outcome.ok) throw new Error('not imported');
    await state().undoImport(outcome.snapshot);
    expect(
      state()
        .cards.map((c) => c.title)
        .sort(),
    ).toEqual(['Learn piano', 'Pay rent']);
    expect(state().settings.cardsPerView).toBe(12);
  });

  it('refuses a file that is not a backup and changes nothing', async () => {
    const { state } = await start();
    expect(await state().importData('nonsense')).toEqual({
      ok: false,
      error: { code: 'invalidJson' },
    });
    expect(state().cards.map((c) => c.title)).toEqual(['Pay rent']);
  });
});
