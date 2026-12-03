import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  createCard,
  defaultCategories,
  problem,
  sequentialIds,
  type Card,
  type FinishProblemCode,
  type Problem,
} from '@domain/model';
import { testCtx } from '../../test/db';
import { CardEditor } from './CardEditor';

const ctx = testCtx();
const categories = defaultCategories(ctx);

function Harness({
  initial = {},
  onFile = () => Promise.resolve(null),
  onChange,
}: {
  initial?: Partial<Card>;
  onFile?: () => Promise<Problem<FinishProblemCode>[] | null>;
  onChange?: (card: Card) => void;
}) {
  const [card, setCard] = useState(() => createCard({ categoryId: 'oneTime', ...initial }, ctx));
  const [newId] = useState(() => sequentialIds('line'));
  return (
    <CardEditor
      card={card}
      categories={categories}
      newId={newId}
      onChange={(next) => {
        setCard(next);
        onChange?.(next);
      }}
      onFile={onFile}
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
