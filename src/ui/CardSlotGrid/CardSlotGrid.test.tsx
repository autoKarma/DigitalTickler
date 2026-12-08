import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CardSlot, CardSlotGrid } from './CardSlotGrid';

describe('CardSlotGrid', () => {
  it('is a named list with one item per slot', () => {
    render(
      <CardSlotGrid label="Today's cards">
        <CardSlot>
          <p>One</p>
        </CardSlot>
        <CardSlot span={2}>
          <p>Routine</p>
        </CardSlot>
        <CardSlot />
      </CardSlotGrid>,
    );
    const list = screen.getByRole('list', { name: "Today's cards" });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('One');
  });

  it('marks long slots and empty slots', () => {
    render(
      <CardSlotGrid label="Cards">
        <CardSlot span={3}>
          <p>Long routine</p>
        </CardSlot>
        <CardSlot>{null}</CardSlot>
      </CardSlotGrid>,
    );
    const [long, empty] = screen.getAllByRole('listitem');
    expect(long).toHaveAttribute('data-span', '3');
    expect(long).not.toHaveAttribute('data-empty');
    expect(empty).toHaveAttribute('data-empty', 'true');
    expect(empty).toBeEmptyDOMElement();
  });

  it('lets a long list skip drawing cards that are off screen, only when asked (D-180)', () => {
    const { rerender } = render(
      <CardSlotGrid label="Cards behind Next month" skipOffscreen>
        <CardSlot>
          <p>One</p>
        </CardSlot>
      </CardSlotGrid>,
    );
    const list = screen.getByRole('list', { name: 'Cards behind Next month' });
    expect(list).toHaveAttribute('data-skip-offscreen', 'true');
    rerender(
      <CardSlotGrid label="Cards behind Next month">
        <CardSlot>
          <p>One</p>
        </CardSlot>
      </CardSlotGrid>,
    );
    expect(list).not.toHaveAttribute('data-skip-offscreen');
  });
});
