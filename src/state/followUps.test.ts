import { describe, expect, it } from 'vitest';
import { createCard } from '@domain/model';
import { testStore } from '../test/store';

describe('app store: follow-ups (D-191, D-193)', () => {
  it('readies a follow-up draft in memory, dated tomorrow and linked to the card', async () => {
    const { store, repos, ctx } = await testStore({ firstRunDone: true });
    const original = createCard(
      { categoryId: 'oneTime', title: 'Call the doctor', status: 'active', zoneId: 'z1' },
      ctx,
    );
    await repos.cards.save(original);
    await store.getState().load();

    expect(store.getState().startFollowUp(original.id)).toBe(true);
    expect(store.getState().followUpDraft).toMatchObject({
      title: 'Follow up: Call the doctor',
      categoryId: 'oneTime',
      status: 'draft',
      dueDate: '2026-12-04',
      zoneId: 'z1',
      followUpOf: original.id,
    });
    // Nothing is saved until the user changes it.
    expect(await repos.cards.list()).toHaveLength(1);
    expect(store.getState().cards).toHaveLength(1);

    store.getState().clearFollowUpDraft();
    expect(store.getState().followUpDraft).toBeNull();
  });

  it('readies nothing for an unknown card', async () => {
    const { store } = await testStore({ firstRunDone: true });
    await store.getState().load();
    expect(store.getState().startFollowUp('nope')).toBe(false);
    expect(store.getState().followUpDraft).toBeNull();
  });
});
