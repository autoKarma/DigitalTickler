import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createCard } from '@domain/model';
import { StoreProvider } from '@state/index';
import { carry } from '../../test/carry';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import { StoreToast } from '@app/shell/StoreToast';
import CardEditorPage from './CardEditorPage';

function setup() {
  return testStore({ firstRunDone: true });
}

describe('CardEditorPage', () => {
  it('saves the card being written, and picks it up again later', async () => {
    const { store, repos } = await setup();
    await store.getState().load();
    const view = render(
      <StoreProvider store={store}>
        <CardEditorPage />
        <StoreToast />
      </StoreProvider>,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Water plants');
    // Leaving the screen saves what is pending straight away.
    view.unmount();
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    const saved = await repos.cards.list();
    expect(saved).toMatchObject([{ title: 'Water plants', status: 'draft' }]);

    render(
      <StoreProvider store={store}>
        <CardEditorPage />
        <StoreToast />
      </StoreProvider>,
    );
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Water plants');
  });

  it('saves after a short pause in typing', async () => {
    const { store, repos } = await setup();
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <CardEditorPage />
        <StoreToast />
      </StoreProvider>,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Dust');
    await act(() => new Promise((resolve) => setTimeout(resolve, 500)));
    expect(await repos.cards.list()).toMatchObject([{ title: 'Dust' }]);
  });

  it('files the card, says so, and starts a new blank card of the same type', async () => {
    const { store, repos } = await setup();
    await repos.cards.save(
      createCard({ categoryId: 'daily', title: 'Make bed', status: 'draft' }, testCtx()),
    );
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <CardEditorPage />
        <StoreToast />
      </StoreProvider>,
    );
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Make bed');
    await userEvent.click(screen.getByRole('button', { name: 'File' }));
    // The toast fades in; on a busy machine it can be found before it is visible.
    await waitFor(() => {
      expect(screen.getByText('Filed “Make bed”')).toBeVisible();
    });
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('');
    expect(screen.getByRole('radio', { name: 'Daily' })).toHaveAttribute('aria-checked', 'true');
    expect(await repos.cards.list()).toMatchObject([{ title: 'Make bed', status: 'active' }]);

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => {
      expect(screen.queryByText('Filed “Make bed”')).not.toBeInTheDocument();
    });
  });

  it('keeps the card on screen when something is missing', async () => {
    const { store } = await setup();
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <CardEditorPage />
        <StoreToast />
      </StoreProvider>,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Dentist');
    await userEvent.click(screen.getByRole('button', { name: 'File' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a date or a tab');
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Dentist');
  });

  it('Discard throws the card away and starts a blank one; Undo brings it back', async () => {
    const { store, repos } = await setup();
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <CardEditorPage />
        <StoreToast />
      </StoreProvider>,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Half an idea');
    await act(() => new Promise((resolve) => setTimeout(resolve, 500)));
    expect(await repos.cards.list()).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: 'Discard card' }));
    expect(await screen.findByText('Discarded “Half an idea”')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('');
    expect(await repos.cards.list()).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Half an idea');
    });
    expect(await repos.cards.list()).toMatchObject([{ title: 'Half an idea', status: 'draft' }]);
  });

  it('Discard on a card never saved just starts again', async () => {
    const { store } = await setup();
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <CardEditorPage />
        <StoreToast />
      </StoreProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Discard card' }));
    expect(await screen.findByText('Discarded the card')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(store.getState().cards).toHaveLength(1);
    });
  });

  it('dropping the card on a slide-out folder files it there, with Edit in the toast', async () => {
    const { store, repos } = await setup();
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <CardEditorPage />
        <StoreToast />
      </StoreProvider>,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Dentist');
    const { drop } = await carry(screen.getByText('Drag the card to a folder'), 'Monday');
    await drop();
    expect(await screen.findByText('Filed “Dentist”')).toBeInTheDocument();
    const [filed] = await repos.cards.list();
    expect(filed).toMatchObject({ status: 'active', dueDate: '2026-12-07', tabId: null });
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(window.location.hash).toBe(`#/card/${filed?.id ?? ''}`);
    window.location.hash = '';
  });

  describe('quick dates above the keyboard (D-103)', () => {
    async function open(categoryId?: string) {
      const { store, repos } = await setup();
      if (categoryId) {
        await repos.cards.save(createCard({ categoryId, status: 'draft' }, testCtx()));
      }
      await store.getState().load();
      render(
        <StoreProvider store={store}>
          <CardEditorPage />
          <StoreToast />
        </StoreProvider>,
      );
      return { store, repos };
    }
    const chips = () => screen.queryByRole('group', { name: 'Quick file' });

    it('one-time cards get Today, Tomorrow, Next week, Next month and Pick a day…', async () => {
      await open();
      const group = chips();
      if (!group) throw new Error('no chips');
      expect(
        within(group)
          .getAllByRole('button')
          .map((b) => b.getAttribute('aria-label') ?? b.textContent),
      ).toEqual(['Today', 'Tomorrow', 'Next week', 'Next month', 'Pick a day…']);
      expect(screen.queryByRole('button', { name: 'Repeats' })).not.toBeInTheDocument();
    });

    it('a chip files the card at once, with the title kept focused until then', async () => {
      const { repos } = await open();
      const title = screen.getByRole('textbox', { name: 'Title' });
      await userEvent.type(title, 'Dentist');
      await userEvent.click(screen.getByRole('button', { name: 'Tomorrow' }));
      expect(await screen.findByText('Filed “Dentist”')).toBeInTheDocument();
      expect(await repos.cards.list()).toMatchObject([
        { title: 'Dentist', status: 'active', dueDate: '2026-12-04', tabId: null },
      ]);
    });

    it('Next week and Next month file the card undated in that tab', async () => {
      const { repos } = await open();
      await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Taxes');
      await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
      expect(await screen.findByText('Filed “Taxes”')).toBeInTheDocument();
      expect(await repos.cards.list()).toMatchObject([{ dueDate: null, tabId: 'nextMonth' }]);
    });

    it('a chip files nothing without a title, and says why', async () => {
      const { repos } = await open();
      await userEvent.click(screen.getByRole('button', { name: 'Today' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Give the card a title first.');
      expect(await repos.cards.list()).toEqual([]);
    });

    it('marks the chip for the date already chosen', async () => {
      await open();
      fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-12-04' } });
      expect(screen.getByRole('button', { name: 'Tomorrow' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
    });

    it('Pick a day… leaves the title and goes to the date', async () => {
      await open();
      const title = screen.getByRole('textbox', { name: 'Title' });
      await userEvent.type(title, 'Dentist');
      await userEvent.click(screen.getByRole('button', { name: 'Pick a day…' }));
      expect(screen.getByLabelText('Date')).toHaveFocus();
    });

    it('recurring cards get no chips and no Repeats button: the schedule is in view (quick fix, D-174)', async () => {
      await open('recurring');
      expect(chips()).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Repeats' })).not.toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'Repeats' })).toBeVisible();
    });

    it('daily cards get neither', async () => {
      await open('daily');
      expect(chips()).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Repeats' })).not.toBeInTheDocument();
    });
  });

  describe('in Daily / Weekly / Monthly (D-174)', () => {
    async function open(card?: Parameters<typeof createCard>[0]) {
      const { store, repos } = await testStore({ firstRunDone: true, mode: 'broad' });
      if (card) await repos.cards.save(createCard({ status: 'draft', ...card }, testCtx()));
      await store.getState().load();
      render(
        <StoreProvider store={store}>
          <CardEditorPage />
          <StoreToast />
        </StoreProvider>,
      );
      return { store, repos };
    }
    const typeNames = () =>
      within(screen.getByRole('radiogroup', { name: 'Card type' }))
        .getAllByRole('radio')
        .map((b) => b.getAttribute('aria-label') ?? b.textContent);

    it('offers Daily, Weekly, Monthly and One-time first, then the other types', async () => {
      await open();
      expect(typeNames().slice(0, 4)).toEqual(['Daily', 'Weekly', 'Monthly', 'One-time']);
      expect(typeNames()).toContain('Idea');
    });

    it('gives every type the chips Today, Daily, Weekly and Monthly, with no date picker', async () => {
      await open({ categoryId: 'recurring', tabId: 'weekly' });
      const group = screen.getByRole('group', { name: 'Quick file' });
      expect(
        within(group)
          .getAllByRole('button')
          .map((b) => b.textContent),
      ).toEqual(['Today', 'Daily', 'Weekly', 'Monthly']);
      expect(screen.getByRole('button', { name: 'Weekly' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    it('the Monthly chip files the card as a Monthly card with no schedule', async () => {
      const { repos } = await open();
      await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Clean the fridge');
      await userEvent.click(
        within(screen.getByRole('group', { name: 'Quick file' })).getByRole('button', {
          name: 'Monthly',
        }),
      );
      expect(await screen.findByText('Filed “Clean the fridge”')).toBeInTheDocument();
      expect(await repos.cards.list()).toMatchObject([
        {
          title: 'Clean the fridge',
          status: 'active',
          categoryId: 'recurring',
          tabId: 'monthly',
          dueDate: null,
          recurrence: null,
        },
      ]);
    });

    it('a Weekly card may be given days of the week, and later none', async () => {
      const { repos } = await open({ categoryId: 'recurring', tabId: 'weekly', title: 'Bins' });
      expect(screen.queryByRole('combobox', { name: 'Repeats' })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Set a day (optional)' }));
      await userEvent.click(screen.getByRole('button', { name: 'Monday' }));
      expect(screen.getByRole('button', { name: 'Monday' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await act(() => new Promise((resolve) => setTimeout(resolve, 500)));
      expect((await repos.cards.list())[0]?.recurrence).toMatchObject({
        freq: 'weekly',
        byWeekday: [1],
      });
      await userEvent.click(screen.getByRole('button', { name: 'No set day' }));
      await act(() => new Promise((resolve) => setTimeout(resolve, 500)));
      expect((await repos.cards.list())[0]?.recurrence).toBeNull();
    });

    it('a Monthly card may be given the first Friday', async () => {
      const { repos } = await open({ categoryId: 'recurring', tabId: 'monthly', title: 'Bills' });
      expect(screen.getByRole('article', { name: 'Bills' })).toHaveTextContent(/^Monthly/);
      await userEvent.click(screen.getByRole('button', { name: 'Set a day (optional)' }));
      await userEvent.selectOptions(screen.getByRole('combobox', { name: 'On' }), 'nthWeekday');
      await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Day' }), 'Friday');
      expect(screen.getByText(/It comes to Today by itself on its day/)).toBeInTheDocument();
      await act(() => new Promise((resolve) => setTimeout(resolve, 500)));
      expect((await repos.cards.list())[0]?.recurrence).toMatchObject({
        freq: 'monthly',
        monthly: { by: 'nthWeekday', nth: 1, weekday: 5 },
      });
    });

    it('picking Weekly on a Monthly card moves it, and drops a schedule that does not suit', async () => {
      const { repos } = await open({ categoryId: 'recurring', tabId: 'monthly', title: 'Bills' });
      await userEvent.click(screen.getByRole('button', { name: 'Set a day (optional)' }));
      await userEvent.selectOptions(screen.getByRole('combobox', { name: 'On' }), 'dayOfMonth');
      await userEvent.click(screen.getByRole('radio', { name: 'Weekly' }));
      await act(() => new Promise((resolve) => setTimeout(resolve, 500)));
      expect(await repos.cards.list()).toMatchObject([
        { categoryId: 'recurring', tabId: 'weekly', recurrence: null },
      ]);
    });
  });

  describe('scheduling a subtask while writing a project (6.3b, D-121)', () => {
    async function writeProject(title = 'Kitchen remodel') {
      const { store, repos } = await setup();
      await store.getState().load();
      render(
        <StoreProvider store={store}>
          <CardEditorPage />
          <StoreToast />
        </StoreProvider>,
      );
      await userEvent.click(screen.getByRole('radio', { name: 'Project' }));
      if (title) await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), title);
      await userEvent.click(screen.getByRole('textbox', { name: 'Details' }));
      await userEvent.keyboard('[[] Pick tiles{Enter}Call plumber');
      return { store, repos };
    }

    it('files the project in Someday behind the scenes and schedules the subtask', async () => {
      const { repos } = await writeProject();
      // No Open buttons while the project is being written.
      expect(screen.queryByRole('button', { name: /^Open “/ })).toBeNull();
      await userEvent.click(screen.getByRole('button', { name: 'Schedule “Call plumber”' }));
      const menu = screen.getByRole('dialog', { name: 'Schedule “Call plumber”' });
      await userEvent.click(within(menu).getByRole('button', { name: 'File in Saturday' }));
      expect(await screen.findByText('Scheduled “Call plumber” → Saturday')).toBeInTheDocument();
      const [project] = (await repos.cards.list()).filter((c) => c.categoryId === 'project');
      expect(project).toMatchObject({ status: 'active', tabId: 'someday' });
      const subtasks = await repos.cards.inProject(project?.id ?? '');
      expect(subtasks.map((c) => [c.title, c.dueDate])).toEqual([
        ['Kitchen remodel: Pick tiles', null],
        ['Kitchen remodel: Call plumber', '2026-12-05'],
      ]);
      // Still writing it: the title is kept, the line shows Saturday, File is there.
      expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Kitchen remodel');
      expect(
        screen.getByRole('button', { name: 'Schedule “Call plumber”, in Saturday' }),
      ).toHaveTextContent('Sat');

      // File then puts it in its place, and a new card starts.
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });
      const { drop } = await carry(screen.getByText('Drag the card to a folder'), 'Spring');
      await drop();
      expect(await screen.findByText('Filed “Kitchen remodel”')).toBeInTheDocument();
      expect((await repos.cards.get(project?.id ?? ''))?.tabId).toBe('spring');
      expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('');
    });

    it('a subtask line carried onto a slide-out folder is scheduled there (7.4)', async () => {
      const { repos } = await writeProject();
      const { menu, drop } = await carry(
        screen.getByRole('button', { name: 'Schedule “Call plumber”' }),
        'Saturday',
      );
      expect(menu).toHaveAccessibleName('Schedule “Call plumber”');
      await drop();
      expect(await screen.findByText('Scheduled “Call plumber” → Saturday')).toBeInTheDocument();
      const [project] = (await repos.cards.list()).filter((c) => c.categoryId === 'project');
      const subtasks = await repos.cards.inProject(project?.id ?? '');
      expect(subtasks.find((c) => c.title.endsWith('Call plumber'))?.dueDate).toBe('2026-12-05');
      // The project is still being written.
      expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Kitchen remodel');
    });

    it('needs a title first', async () => {
      const { repos } = await writeProject('');
      await userEvent.click(screen.getByRole('button', { name: 'Schedule “Pick tiles”' }));
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'File in Saturday' }),
      );
      expect(await screen.findByText('Give the project a title first.')).toBeInTheDocument();
      expect((await repos.cards.list()).every((c) => c.status === 'draft')).toBe(true);
    });

    it('Discard throws away the project and its subtasks; Undo brings them back', async () => {
      const { repos } = await writeProject();
      await userEvent.click(screen.getByRole('button', { name: 'Schedule “Pick tiles”' }));
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'File in Thursday' }),
      );
      expect(await screen.findByText('Scheduled “Pick tiles” → Today')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Discard card' }));
      const toast = (await screen.findByText('Discarded “Kitchen remodel”')).closest(
        '[role="status"]',
      );
      await waitFor(async () => {
        expect(await repos.cards.list()).toEqual([]);
      });
      if (!(toast instanceof HTMLElement)) throw new Error('no toast');
      await userEvent.click(within(toast).getByRole('button', { name: 'Undo' }));
      await waitFor(async () => {
        expect((await repos.cards.list()).map((c) => c.title).sort()).toEqual([
          'Kitchen remodel',
          'Kitchen remodel: Call plumber',
          'Kitchen remodel: Pick tiles',
        ]);
      });
      expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Kitchen remodel');
    });
  });

  describe('a follow-up from the Today toast (D-191, D-193)', () => {
    async function withFollowUp() {
      const { store, repos } = await setup();
      const original = {
        ...createCard(
          { categoryId: 'oneTime', title: 'Call the doctor', status: 'active' },
          testCtx(),
        ),
        id: 'original',
      };
      await repos.cards.save(original);
      // An older unfinished draft, which the follow-up comes before.
      await repos.cards.save({
        ...createCard({ categoryId: 'oneTime', title: 'Old draft', status: 'draft' }, testCtx()),
        id: 'old-draft',
      });
      await store.getState().load();
      store.getState().startFollowUp(original.id);
      const view = render(
        <StoreProvider store={store}>
          <CardEditorPage />
          <StoreToast />
        </StoreProvider>,
      );
      return { store, repos, original, view };
    }

    it('opens on the follow-up, behind Tomorrow, and files it there', async () => {
      const { store, repos, original } = await withFollowUp();
      expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue(
        'Follow up: Call the doctor',
      );
      expect(store.getState().followUpDraft).toBeNull();
      await userEvent.click(screen.getByRole('button', { name: 'File' }));
      await waitFor(() => {
        expect(screen.getByText('Filed “Follow up: Call the doctor”')).toBeVisible();
      });
      const filed = (await repos.cards.list()).find((c) => c.followUpOf === original.id);
      expect(filed).toMatchObject({ status: 'active', dueDate: '2026-12-04' });
    });

    it('saves the follow-up, still linked, once it is changed', async () => {
      const { repos, original, view } = await withFollowUp();
      await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), ' again');
      view.unmount();
      await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
      const saved = (await repos.cards.list()).find((c) => c.followUpOf === original.id);
      expect(saved).toMatchObject({
        title: 'Follow up: Call the doctor again',
        status: 'draft',
        dueDate: '2026-12-04',
      });
    });

    it('leaves nothing behind when closed untouched, and next time opens the usual draft', async () => {
      const { store, repos, original, view } = await withFollowUp();
      view.unmount();
      await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
      expect((await repos.cards.list()).some((c) => c.followUpOf === original.id)).toBe(false);
      render(
        <StoreProvider store={store}>
          <CardEditorPage />
        </StoreProvider>,
      );
      expect(screen.getAllByRole('textbox', { name: 'Title' }).at(-1)).toHaveValue('Old draft');
    });
  });
});
