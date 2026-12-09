import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreProvider } from '@state/index';
import { testStore } from '../../test/store';
import SettingsPage from './SettingsPage';

describe('SettingsPage', () => {
  it('turns the gaps left by completed cards off and on, and saves the choice (D-081)', async () => {
    const { store, repos } = await testStore({ firstRunDone: true });
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <SettingsPage />
      </StoreProvider>,
    );
    const gaps = screen.getByRole('checkbox', { name: /Leave a gap where completed cards were/ });
    expect(gaps).toBeChecked();
    await userEvent.click(gaps);
    await waitFor(async () => {
      expect((await repos.settings.get()).autoCondense).toBe(true);
    });
    expect(gaps).not.toBeChecked();
    await userEvent.click(gaps);
    await waitFor(() => {
      expect(store.getState().settings.autoCondense).toBe(false);
    });
  });

  it('sets the text size on routine cards (D-108)', async () => {
    const { store, repos } = await testStore({ firstRunDone: true });
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <SettingsPage />
      </StoreProvider>,
    );
    const size = screen.getByRole('combobox', { name: 'Text size on routine cards' });
    expect(size).toHaveValue('asCards');
    await userEvent.selectOptions(size, 'Large');
    await waitFor(async () => {
      expect((await repos.settings.get()).routineTextSize).toBe('large');
    });
  });

  it('turns the time-of-day rows on, off by default, and renames the areas (D-186)', async () => {
    const { store, repos } = await testStore({ firstRunDone: true });
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <SettingsPage />
      </StoreProvider>,
    );
    const choices = screen.getByRole('checkbox', { name: /Time of day in the menu and editor/ });
    expect(choices).not.toBeChecked();
    await userEvent.click(choices);
    await waitFor(async () => {
      expect((await repos.settings.get()).dayPartChoices).toBe(true);
    });

    const names = screen.getByRole('group', { name: 'Names of the areas' });
    const morning = within(names).getByRole('textbox', { name: 'Name of the morning area' });
    await userEvent.clear(morning);
    await userEvent.type(morning, 'Early');
    await waitFor(async () => {
      expect((await repos.settings.get()).dayPartNames.morning).toBe('Early');
    });
    // Left empty, a name goes back to the default when the field is left.
    const evening = within(names).getByRole('textbox', { name: 'Name of the evening area' });
    await userEvent.clear(evening);
    expect(evening).toHaveValue('');
    await userEvent.tab();
    expect(evening).toHaveValue('Evening');
    expect((await repos.settings.get()).dayPartNames).toEqual({
      morning: 'Early',
      afternoon: 'Afternoon',
      evening: 'Evening',
    });
  });

  it('links to the style guide', async () => {
    const { store } = await testStore({ firstRunDone: true });
    render(
      <StoreProvider store={store}>
        <SettingsPage />
      </StoreProvider>,
    );
    expect(screen.getByRole('link', { name: 'Style guide' })).toHaveAttribute(
      'href',
      '#/styleguide',
    );
  });

  async function openPage(initial: Parameters<typeof testStore>[0] = { firstRunDone: true }) {
    const { store, repos } = await testStore(initial);
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <SettingsPage />
      </StoreProvider>,
    );
    return { store, saved: () => repos.settings.get() };
  }

  it('shows the sections in order on one page (D-146, D-171)', async () => {
    await openPage();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Card box layout',
      'Today',
      'Cards',
      'Card types',
      'Tab colors',
      'Calendar',
      'Nudges',
      'Metrics',
      'Starter packs',
      'Backup',
    ]);
  });

  describe('Today (part 7.3a)', () => {
    it('steps the cards on one screen between 4 and 16 and saves each step', async () => {
      const { saved } = await openPage();
      const section = screen.getByRole('region', { name: 'Today' });
      const stepper = within(section).getByRole('group', { name: 'Cards on one screen' });
      expect(stepper).toHaveTextContent('8 cards');
      await userEvent.click(within(stepper).getByRole('button', { name: /^More/ }));
      await waitFor(async () => {
        expect((await saved()).cardsPerView).toBe(9);
      });
      expect(stepper).toHaveTextContent('9 cards');
    });

    it('stops at the smallest number', async () => {
      const { saved } = await openPage({ firstRunDone: true, cardsPerView: 5 });
      const fewer = screen.getByRole('button', { name: 'Fewer: Cards on one screen' });
      await userEvent.click(fewer);
      await waitFor(async () => {
        expect((await saved()).cardsPerView).toBe(4);
      });
      expect(fewer).toBeDisabled();
    });
  });

  describe('Nudges (part 9.4, D-171)', () => {
    afterEach(() => {
      window.location.hash = '';
    });

    it('sets after how many skips "hard to start" is asked, and turns it off', async () => {
      const { saved } = await openPage();
      const section = screen.getByRole('region', { name: 'Nudges' });
      const ask = within(section).getByRole('checkbox', {
        name: /Ask when a card looks hard to start/,
      });
      expect(ask).toBeChecked();
      const stepper = within(section).getByRole('group', { name: 'Ask after' });
      expect(stepper).toHaveTextContent('3 skips');
      await userEvent.click(within(stepper).getByRole('button', { name: /^More/ }));
      await waitFor(async () => {
        expect((await saved()).hardToStart).toEqual({ ask: true, afterSkips: 4 });
      });
      await userEvent.click(ask);
      await waitFor(async () => {
        expect((await saved()).hardToStart).toEqual({ ask: false, afterSkips: 4 });
      });
      expect(within(section).queryByRole('group', { name: 'Ask after' })).toBeNull();
    });

    it('#/settings/nudges brings the section into view', async () => {
      window.location.hash = '#/settings/nudges';
      await openPage();
      expect(screen.getByRole('heading', { name: 'Nudges' })).toHaveFocus();
    });
  });

  describe('Cards (part 7.3a)', () => {
    it('sets the card text size with the slider and scales the sample card', async () => {
      const { saved } = await openPage();
      const slider = screen.getByRole('slider', { name: 'Text size on cards' });
      expect(slider).toHaveValue('1');
      expect(slider).toHaveAttribute('aria-valuetext', '100%');
      fireEvent.change(slider, { target: { value: '1.5' } });
      await waitFor(async () => {
        expect((await saved()).fontScale).toBe(1.5);
      });
      expect(screen.getByText('150%')).toBeInTheDocument();
      const sample = screen.getByRole('figure', { name: 'Sample card' });
      expect(sample.style.getPropertyValue('--card-text-scale')).toBe('1.5');
      expect(within(sample).getByRole('heading', { name: 'Water the plants' })).toBeInTheDocument();
    });

    it('lets routine cards follow the card text size without a note (D-148)', async () => {
      await openPage();
      expect(
        screen.getByRole('combobox', { name: 'Text size on routine cards' }),
      ).toHaveDisplayValue('Same as card text');
      fireEvent.change(screen.getByRole('slider', { name: 'Text size on cards' }), {
        target: { value: '1.25' },
      });
      expect(screen.queryByText(/Routine cards keep their own text size/)).toBeNull();
    });

    it('says when routine cards keep their own size and offers to change them too (D-148)', async () => {
      const { saved } = await openPage({ firstRunDone: true, routineTextSize: 'large' });
      expect(screen.queryByText(/Routine cards keep their own text size/)).toBeNull();
      fireEvent.change(screen.getByRole('slider', { name: 'Text size on cards' }), {
        target: { value: '1.25' },
      });
      expect(
        await screen.findByText('Routine cards keep their own text size (large).'),
      ).toBeVisible();
      await userEvent.click(
        screen.getByRole('button', { name: 'Use card text size for routines too' }),
      );
      await waitFor(async () => {
        expect(await saved()).toMatchObject({ routineTextSize: 'asCards', fontScale: 1.25 });
      });
      expect(screen.queryByText(/Routine cards keep their own text size/)).toBeNull();
      expect(
        screen.getByRole('combobox', { name: 'Text size on routine cards' }),
      ).toHaveDisplayValue('Same as card text');
    });

    it('turns the handwritten card text on', async () => {
      const { saved } = await openPage();
      await userEvent.click(screen.getByRole('checkbox', { name: /Handwritten card text/ }));
      await waitFor(async () => {
        expect((await saved()).handwriting).toBe(true);
      });
    });
  });

  describe('Calendar (part 7.3a)', () => {
    it('sets the week start and the review day', async () => {
      const { saved } = await openPage();
      const weekStart = screen.getByRole('combobox', { name: 'Week starts on' });
      const review = screen.getByRole('combobox', { name: 'Weekly review day' });
      expect(weekStart).toHaveDisplayValue('Sunday');
      expect(review).toHaveDisplayValue('Sunday');
      await userEvent.selectOptions(weekStart, 'Monday');
      await userEvent.selectOptions(review, 'Friday');
      await waitFor(async () => {
        expect(await saved()).toMatchObject({ weekStartsOn: 1, reviewDay: 5 });
      });
    });

    it('turns the month tabs on', async () => {
      const { saved } = await openPage();
      const months = screen.getByRole('checkbox', { name: /A tab for each month/ });
      expect(months).not.toBeChecked();
      await userEvent.click(months);
      await waitFor(async () => {
        expect((await saved()).showMonthTabs).toBe(true);
      });
    });

    it('in Classic, has no month tab switch, since the months are always there (D-172)', async () => {
      await openPage({ firstRunDone: true, mode: 'classic' });
      expect(screen.queryByRole('checkbox', { name: /A tab for each month/ })).toBeNull();
      expect(screen.getByText('Sets the day a week begins.')).toBeVisible();
    });
  });

  describe('Metrics (part 4.3)', () => {
    async function open() {
      const { store, repos } = await testStore({ firstRunDone: true });
      await store.getState().load();
      render(
        <StoreProvider store={store}>
          <SettingsPage />
        </StoreProvider>,
      );
      const section = screen.getByRole('region', { name: 'Metrics' });
      const saved = async () => (await repos.settings.get()).metrics;
      return { store, section, saved };
    }

    it('shows the defaults: shown, auto, ratio, default colors', async () => {
      const { section } = await open();
      expect(
        within(section).getByRole('checkbox', { name: /Show metrics on cards/ }),
      ).toBeChecked();
      expect(
        within(section).getByRole('combobox', { name: 'Start counting again' }),
      ).toHaveDisplayValue('Auto (by how often it’s due)');
      expect(
        within(section).getByRole('combobox', { name: 'Show the numbers as' }),
      ).toHaveDisplayValue('Ratio (12/15)');
      for (const name of ['Done squares', 'Skipped squares']) {
        const group = within(section).getByRole('group', { name });
        expect(within(group).getByRole('radio', { name: 'Default' })).toBeChecked();
        expect(within(group).queryByRole('radio', { name: 'As in Settings' })).toBeNull();
      }
    });

    it('hides metrics everywhere, and the other choices with them', async () => {
      const { section, saved } = await open();
      await userEvent.click(within(section).getByRole('checkbox', { name: /Show metrics/ }));
      await waitFor(async () => {
        expect((await saved()).enabled).toBe(false);
      });
      expect(within(section).queryByRole('combobox', { name: 'Start counting again' })).toBeNull();
    });

    it('saves the reset interval and the percentage at once', async () => {
      const { section, saved } = await open();
      await userEvent.selectOptions(
        within(section).getByRole('combobox', { name: 'Start counting again' }),
        'Every year',
      );
      await userEvent.selectOptions(
        within(section).getByRole('combobox', { name: 'Show the numbers as' }),
        'Percentage (80%)',
      );
      await waitFor(async () => {
        expect(await saved()).toMatchObject({ resetInterval: 'year', display: 'percent' });
      });
    });

    it('saves a preset, a custom and the default color', async () => {
      const { section, saved, store } = await open();
      const done = within(section).getByRole('group', { name: 'Done squares' });
      const skipped = within(section).getByRole('group', { name: 'Skipped squares' });
      await userEvent.click(within(done).getByRole('radio', { name: 'Rose' }));
      await waitFor(() => {
        expect(store.getState().settings.metrics.completeColor).toBe('#e6a3b5');
      });
      fireEvent.change(within(skipped).getByLabelText('Custom color'), {
        target: { value: '#778899' },
      });
      await waitFor(async () => {
        expect(await saved()).toMatchObject({ completeColor: '#e6a3b5', skipColor: '#778899' });
      });
      await userEvent.click(within(done).getByRole('radio', { name: 'Default' }));
      await waitFor(async () => {
        expect((await saved()).completeColor).toBeNull();
      });
    });
  });
});
