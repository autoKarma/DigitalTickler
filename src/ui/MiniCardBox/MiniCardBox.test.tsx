import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MiniCardBox } from './MiniCardBox';
import { MAX_SLIVERS, sampleCards } from './sampleCards';

const cards = (...ids: string[]) => ids.map((categoryId) => ({ categoryId }));

describe('MiniCardBox', () => {
  it('reads as empty when there are no cards', () => {
    const { container } = render(<MiniCardBox label="This week" cards={[]} />);
    expect(screen.getByRole('img', { name: 'This week, empty' })).toBeVisible();
    expect(container.querySelectorAll('[data-category]')).toHaveLength(0);
  });

  it('draws one colored edge per card and counts them', () => {
    const { container } = render(
      <MiniCardBox label="Card box" cards={cards('daily', 'recurring', 'idea')} />,
    );
    expect(screen.getByRole('img', { name: 'Card box, 3 cards' })).toBeVisible();
    const drawn = [...container.querySelectorAll('[data-category]')].map((el) =>
      el.getAttribute('data-category'),
    );
    expect(drawn.sort()).toEqual(['daily', 'idea', 'recurring']);
  });

  it('uses singular wording for one card', () => {
    render(<MiniCardBox label="This week" cards={cards('oneTime')} />);
    expect(screen.getByRole('img', { name: 'This week, 1 card' })).toBeVisible();
  });

  it('caps the drawn edges for a full box but still counts every card', () => {
    const many = cards(...Array<string>(40).fill('daily'));
    const { container } = render(<MiniCardBox label="Card box" cards={many} />);
    expect(screen.getByRole('img', { name: 'Card box, 40 cards' })).toBeVisible();
    expect(container.querySelectorAll('[data-category]')).toHaveLength(MAX_SLIVERS);
  });

  it('is a button when selectable', async () => {
    const onSelect = vi.fn();
    render(<MiniCardBox label="Card box" cards={[]} onSelect={onSelect} />);
    await userEvent.click(screen.getByRole('button', { name: 'Card box, empty' }));
    expect(onSelect).toHaveBeenCalledOnce();
  });
});

describe('sampleCards', () => {
  it('keeps every card when they fit', () => {
    expect(sampleCards([1, 2, 3], 8)).toEqual([1, 2, 3]);
  });

  it('samples evenly so each color group keeps its share', () => {
    const input = [...Array<string>(20).fill('a'), ...Array<string>(20).fill('b')];
    const sample = sampleCards(input, 8);
    expect(sample).toHaveLength(8);
    expect(sample.filter((x) => x === 'a')).toHaveLength(4);
  });
});
