import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  createCard,
  defaultCategories,
  defaultSettings,
  localDate,
  problem,
  sequentialIds,
  type Card,
  type Category,
  type FinishProblemCode,
  type Problem,
  type TabId,
} from '@domain/model';
import { testCtx } from '../../test/db';
import { CardEditor } from './CardEditor';

const ctx = testCtx();
const categories = defaultCategories(ctx);

const settings = defaultSettings();
// Thursday 3 December 2026.
const today = localDate('2026-12-03');

function Harness({
  initial = {},
  mode,
  onFile = () => Promise.resolve(null),
  onFileIn = () => Promise.resolve(null),
  onDelete = () => undefined,
  onChange,
  types = categories,
}: {
  types?: Category[];
  initial?: Partial<Card>;
  mode?: 'new' | 'edit';
  onFile?: () => Promise<Problem<FinishProblemCode>[] | null>;
  onFileIn?: (tabId: TabId) => Promise<Problem<FinishProblemCode>[] | null>;
  onDelete?: () => void;
  onChange?: (card: Card) => void;
}) {
  const [card, setCard] = useState(() => createCard({ categoryId: 'oneTime', ...initial }, ctx));
  const [newId] = useState(() => sequentialIds('line'));
  return (
    <CardEditor
      card={card}
      categories={types}
      newId={newId}
      onChange={(next) => {
        setCard(next);
        onChange?.(next);
      }}
      onFile={onFile}
      onFileIn={onFileIn}
      onDelete={onDelete}
      today={today}
      settings={settings}
      {...(mode && { mode })}
    />
  );
}

const card = () => screen.getByRole('article');
const values = (name: string) =>
  screen.getAllByRole<HTMLTextAreaElement>('textbox', { name }).map((t) => t.value);
const title = () => screen.getByRole('textbox', { name: 'Title' });

describe('CardEditor', () => {
  it('starts as a blank white One-time card with the title ready to type', () => {
    render(<Harness />);
    expect(card()).toHaveAttribute('data-category', 'oneTime');
    expect(card()).toHaveAccessibleName('New card');
    expect(screen.getByText('One-time', { selector: 'span' })).toBeVisible();
    expect(title()).toHaveFocus();
    expect(screen.getByRole('textbox', { name: 'Details' })).toHaveAttribute(
      'placeholder',
      'Notes or checklist',
    );
  });

  it('offers every category as a type button, and the card takes the chosen color', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const types = screen.getAllByRole('radio');
    expect(types.map((t) => t.textContent)).toEqual([
      'Daily',
      'Recurring',
      'One-time',
      'Idea',
      'Project',
    ]);
    await userEvent.click(screen.getByRole('radio', { name: 'Idea' }));
    expect(screen.getByRole('radio', { name: 'Idea' })).toHaveAttribute('aria-checked', 'true');
    expect(card()).toHaveAttribute('data-category', 'idea');
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ categoryId: 'idea' }));
  });

  it('keeps the title on one line and moves on to the details with Enter', async () => {
    render(<Harness />);
    await userEvent.type(title(), 'Make bed{Enter}');
    expect(title()).toHaveValue('Make bed');
    expect(card()).toHaveAccessibleName('Make bed');
    expect(screen.getByRole('textbox', { name: 'Details' })).toHaveFocus();
  });

  it('tabs from the title through the details to File', async () => {
    render(<Harness />);
    await userEvent.tab();
    expect(screen.getByRole('textbox', { name: 'Details' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'File' })).toHaveFocus();
  });

  it('writes notes and checklists: shortcut, Enter, the Checklist button and ticking', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const details = screen.getByRole('textbox', { name: 'Details' });
    await userEvent.click(details);
    await userEvent.keyboard('Groceries{Enter}[[] milk{Enter}eggs{Enter}{Enter}done');
    expect(values('Checklist item')).toEqual(['milk', 'eggs']);
    expect(values('Details')).toEqual(['Groceries', 'done']);

    // The Checklist button switches the line the caret is in.
    await userEvent.click(screen.getByRole('button', { name: 'Checklist' }));
    expect(screen.getAllByRole('textbox', { name: 'Checklist item' })).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Checklist' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await userEvent.click(screen.getByRole('checkbox', { name: 'Done: milk' }));
    expect(screen.getByRole('checkbox', { name: 'Done: milk' })).toBeChecked();
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        details: [
          expect.objectContaining({ type: 'text', text: 'Groceries' }),
          expect.objectContaining({ type: 'checklist', text: 'milk', checked: true }),
          expect.objectContaining({ type: 'checklist', text: 'eggs', checked: false }),
          expect.objectContaining({ type: 'checklist', text: 'done' }),
        ],
      }),
    );
  });

  it('Backspace at the start of a checklist item makes it text, then joins it to the line above', async () => {
    render(<Harness initial={{ details: [{ id: 'a', type: 'text', text: 'Shop' }] }} />);
    const details = screen.getByRole('textbox', { name: 'Details' });
    await userEvent.click(details);
    await userEvent.keyboard('{End}{Enter}- bread');
    expect(screen.getByRole('textbox', { name: 'Checklist item' })).toHaveValue('bread');
    await userEvent.keyboard('{Home}{Backspace}');
    expect(screen.queryByRole('textbox', { name: 'Checklist item' })).not.toBeInTheDocument();
    await userEvent.keyboard('{Backspace}');
    expect(screen.getByRole('textbox', { name: 'Details' })).toHaveValue('Shopbread');
  });

  it('the Checklist button works before a line has been chosen', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'Checklist' }));
    expect(screen.getByRole('textbox', { name: 'Checklist item' })).toHaveFocus();
  });

  it('says what is missing when File cannot file the card, and clears it on the next edit', async () => {
    const onFile = vi.fn(() =>
      Promise.resolve([problem('titleRequired', 'title'), problem('tabOrDateRequired', 'tabId')]),
    );
    render(<Harness onFile={onFile} />);
    await userEvent.click(screen.getByRole('button', { name: 'File' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Give the card a title first.');
    expect(alert).toHaveTextContent('Choose a date or a tab to file it in.');
    expect(title()).toHaveFocus();
    expect(title()).toHaveAttribute('aria-invalid', 'true');

    await userEvent.type(title(), 'x');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the recurring-card messages', async () => {
    render(
      <Harness
        onFile={() =>
          Promise.resolve([
            problem('recurrenceRequired', 'recurrence'),
            problem('invalidRecurrence', 'recurrence'),
          ])
        }
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'File' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Choose how often it repeats.Check how often it repeats.',
    );
  });

  it('shows no message when the card is filed', async () => {
    const onFile = vi.fn(() => Promise.resolve(null));
    render(<Harness onFile={onFile} />);
    await userEvent.click(screen.getByRole('button', { name: 'File' }));
    expect(onFile).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('CardEditor: filing (part 3.3)', () => {
  const rail = () => screen.getByRole('group', { name: 'File in a tab' });

  it('shows the date picker and the tab rail for one-time, idea and project cards only', async () => {
    render(<Harness />);
    expect(screen.getByLabelText('Date')).toBeVisible();
    expect(
      within(rail())
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual([
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Next week',
      'This month',
      'Next month',
      'Spring',
      'Summer',
      'Fall',
      'Winter',
      'Someday',
    ]);
    expect(screen.getByText('Pick a date, or drop the card on a tab.')).toBeVisible();

    await userEvent.click(screen.getByRole('radio', { name: 'Daily' }));
    expect(screen.queryByLabelText('Date')).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'File in a tab' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Idea' }));
    expect(screen.getByText('Goes in Someday unless you pick a date or a tab.')).toBeVisible();
    expect(within(rail()).getByRole('button', { name: 'File in Someday' })).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  it('picking a date shows the tab File will use', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} initial={{ tabId: 'nextWeek' }} />);
    expect(screen.getByText('Filed in Next week')).toBeVisible();
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-12-05' } });
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ dueDate: '2026-12-05', tabId: null }),
    );
    expect(screen.getByText(/Dec 5 → files in Saturday/)).toBeVisible();
    expect(within(rail()).getByRole('button', { name: 'File in Saturday' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Clear date' }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ dueDate: null }));
  });

  it('tapping a tab files the card there at once (D-078)', async () => {
    const onFileIn = vi.fn(() => Promise.resolve(null));
    render(<Harness onFileIn={onFileIn} />);
    await userEvent.click(screen.getByRole('button', { name: 'File in Next week' }));
    expect(onFileIn).toHaveBeenCalledWith('nextWeek');
  });

  it('says what is missing when a tab cannot take the card', async () => {
    render(<Harness onFileIn={() => Promise.resolve([problem('titleRequired', 'title')])} />);
    await userEvent.click(screen.getByRole('button', { name: 'File in Monday' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Give the card a title first.');
  });

  it('Discard throws away a new card; Delete and Save edit a finished one', async () => {
    const onDelete = vi.fn();
    const view = render(<Harness onDelete={onDelete} />);
    await userEvent.click(screen.getByRole('button', { name: 'Discard card' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    view.unmount();

    render(<Harness mode="edit" initial={{ title: 'Call mom', status: 'active' }} />);
    expect(screen.getByRole('button', { name: 'Delete card' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Save' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'File' })).not.toBeInTheDocument();
    // Editing doesn't pop up the keyboard.
    expect(title()).not.toHaveFocus();
  });

  it('keeps Tab going from the details straight to File', async () => {
    render(<Harness />);
    await userEvent.tab();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'File' })).toHaveFocus();
  });

  it('shows a drag handle only when the card can be dropped on a tab', async () => {
    render(<Harness />);
    expect(screen.getByText('Drag the card to a tab')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Recurring' }));
    expect(screen.queryByText('Drag the card to a tab')).not.toBeInTheDocument();
  });
});

describe('CardEditor: repeat schedule (part 3.3)', () => {
  const repeats = () => screen.getByRole('combobox', { name: 'Repeats' });

  it('starts a card of a type with a default frequency on that repeat (D-153)', async () => {
    const recurring = categories.map((c) =>
      c.id === 'recurring' ? { ...c, defaultFrequency: 'weekly' as const } : c,
    );
    const onChange = vi.fn();
    render(<Harness onChange={onChange} types={recurring} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Recurring' }));
    const last = onChange.mock.lastCall?.[0] as Card | undefined;
    expect(last).toMatchObject({
      categoryId: 'recurring',
      recurrence: { freq: 'weekly', byWeekday: [4], start: '2026-12-03' },
    });
    expect(repeats()).toHaveDisplayValue('Weekly on Thu');
  });

  it('keeps a repeat the card already has when its type changes', async () => {
    const recurring = categories.map((c) =>
      c.id === 'recurring' ? { ...c, defaultFrequency: 'yearly' as const } : c,
    );
    render(<Harness types={recurring} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Recurring' }));
    await userEvent.selectOptions(repeats(), 'Daily');
    await userEvent.click(screen.getByRole('radio', { name: 'One-time' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Recurring' }));
    expect(repeats()).toHaveDisplayValue('Daily');
  });

  it('offers quick choices based on today, and fills in Start on', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} initial={{ categoryId: 'recurring' }} />);
    expect(screen.getByText('Choose how often it repeats.')).toBeVisible();
    expect(
      within(repeats())
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual([
      'Choose…',
      'Daily',
      'Weekly on Thu',
      'Monthly on the first Thursday',
      'Annually on Dec 3',
      'Weekly on weekdays',
      'Custom…',
    ]);
    await userEvent.selectOptions(repeats(), 'Weekly on weekdays');
    const last = onChange.mock.lastCall?.[0] as Card | undefined;
    expect(last?.recurrence).toMatchObject({ freq: 'weekly', byWeekday: [1, 2, 3, 4, 5] });
    expect(screen.getByLabelText('Start on')).toHaveValue('2026-12-03');
    expect(screen.getByText(/Weekly on weekdays, starting Thu, Dec 3/)).toBeVisible();

    fireEvent.change(screen.getByLabelText('Start on'), { target: { value: '2026-12-14' } });
    expect(screen.getByText(/starting Mon, Dec 14/)).toBeVisible();
    expect(repeats()).toHaveValue('weekdays');
  });

  it('Custom… gives every option, and keeps Start on fitting the pattern', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} initial={{ categoryId: 'recurring' }} />);
    await userEvent.selectOptions(repeats(), 'Custom…');
    expect(screen.getByRole('button', { name: 'Thursday' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Tuesdays and Thursdays, every 2 weeks.
    await userEvent.click(screen.getByRole('button', { name: 'Tuesday' }));
    fireEvent.change(screen.getByLabelText('Every'), { target: { value: '2' } });
    expect(screen.getByText(/Every 2 weeks on Tue, Thu, starting Thu, Dec 3/)).toBeVisible();

    // No days at all says so.
    await userEvent.click(screen.getByRole('button', { name: 'Tuesday' }));
    await userEvent.click(screen.getByRole('button', { name: 'Thursday' }));
    expect(screen.getByText('Pick at least one day of the week.')).toBeVisible();

    // Monthly on the first Thursday, ending after 6 times.
    await userEvent.selectOptions(screen.getByLabelText('Unit'), 'months');
    await userEvent.selectOptions(screen.getByLabelText('Which day'), 'On the first Thursday');
    await userEvent.click(screen.getByRole('radio', { name: /After/ }));
    fireEvent.change(screen.getByLabelText('Number of times'), { target: { value: '6' } });
    expect(
      screen.getByText(/Every 2 months on the first Thursday, 6 times, starting Thu, Dec 3/),
    ).toBeVisible();

    await userEvent.click(screen.getByRole('radio', { name: /^On\b/ }));
    fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2027-06-30' } });
    expect(screen.getByText(/until Jun 30, 2027/)).toBeVisible();
    await userEvent.click(screen.getByRole('radio', { name: 'Never' }));
    await userEvent.selectOptions(screen.getByLabelText('Unit'), 'years');
    expect(screen.getByText(/Every 2 years on Dec 3, starting Thu, Dec 3/)).toBeVisible();
    await userEvent.selectOptions(screen.getByLabelText('Unit'), 'days');
    expect(screen.getByText(/Every 2 days/)).toBeVisible();
    expect(onChange).toHaveBeenCalled();
  });

  it('opens a custom schedule in the custom form, and goes back to a quick choice', async () => {
    render(
      <Harness
        initial={{
          categoryId: 'recurring',
          recurrence: {
            freq: 'monthly',
            interval: 1,
            monthly: { by: 'dayOfMonth', day: 15 },
            start: localDate('2026-12-15'),
            end: { type: 'never' },
          },
        }}
      />,
    );
    expect(repeats()).toHaveValue('custom');
    expect(screen.getByLabelText('Which day')).toHaveDisplayValue('On day 15');
    await userEvent.selectOptions(repeats(), 'Daily');
    expect(screen.queryByLabelText('Every')).not.toBeInTheDocument();
  });
});
