/** Helpers for data-layer tests: fresh in-memory databases (fake-indexeddb). */
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { fixedClock } from '@domain/clock';
import { sequentialIds, type ModelContext } from '@domain/model';
import { openDatabase, type OpenOptions } from '@data/seed';
import { MIGRATIONS, type Migration } from '@data/schema';
import { TicklerDb } from '@data/db';

export function testCtx(now = '2026-12-03T12:00:00Z'): ModelContext {
  return { clock: fixedClock(now), newId: sequentialIds('t') };
}

/** One isolated IndexedDB per call, so tests never share data. */
export function memoryIdb(): NonNullable<OpenOptions['dexie']> {
  return { indexedDB: new IDBFactory(), IDBKeyRange };
}

/** A freshly opened and seeded database in its own in-memory IndexedDB. */
export async function freshDb(options: OpenOptions = {}, ctx: ModelContext = testCtx()) {
  return openDatabase(ctx, { name: 'test', dexie: memoryIdb(), ...options });
}

/** An unopened, unseeded database on a given IndexedDB (for migration tests). */
export function rawDb(
  dexie: NonNullable<OpenOptions['dexie']>,
  migrations: readonly Migration[] = MIGRATIONS,
) {
  return new TicklerDb('test', migrations, dexie);
}
