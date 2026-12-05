import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createTheme } from '@ui/theme/theme';
import { BOX, tallBox } from './layout';
import { MiniCardBox, type CardBoxSection } from './MiniCardBox';
import { sampleCards } from './sampleCards';

const theme = createTheme();

const sections: CardBoxSection[] = [
  { id: 'sun', label: 'Sunday', abbr: 'Sun', colorId: 'day', cards: [{ categoryId: 'daily' }] },
  {
    id: 'next',
    label: 'Next week',
    colorId: 'future',
    cards: [{ categoryId: 'oneTime' }, { categoryId: 'recurring' }],
  },
  { id: 'archive', label: 'Archive', colorId: 'archive', cards: [] },
];

describe('MiniCardBox', () => {
  it('reads as empty when there are no cards', () => {
    render(<MiniCardBox label="This week" sections={[]} />);
    expect(screen.getByRole('img', { name: 'This week, empty' })).toBeVisible();
  });

  it('counts every card across the sections', () => {
    render(<MiniCardBox label="Card box" sections={sections} />);
    expect(screen.getByRole('img', { name: 'Card box, 3 cards' })).toBeVisible();
  });

  it('uses singular wording for one card', () => {
    render(<MiniCardBox label="This week" sections={sections.slice(0, 1)} />);
    expect(screen.getByRole('img', { name: 'This week, 1 card' })).toBeVisible();
  });

  it('draws a divider per section in its tab color, and the cards in their category colors', () => {
    const { container } = render(<MiniCardBox label="Card box" sections={sections} />);
    const tabs = [...container.querySelectorAll('[data-tab]')];
    // Back to front.
    expect(tabs.map((t) => t.getAttribute('data-tab'))).toEqual(['archive', 'next', 'sun']);
    expect(tabs[2]?.querySelector('path')).toHaveAttribute('fill', theme.tabs.day.paper);
    const recurring = container.querySelector('[data-category="recurring"]');
    expect(recurring).toHaveAttribute('fill', theme.categories.recurring.paper);
    // Dividers further back are a touch darker (D-130); the front one keeps its own color.
    const archive = tabs[0]?.querySelector('path');
    expect(archive?.getAttribute('fill')).not.toBe(theme.tabs.archive.paper);
    expect(archive?.getAttribute('fill')).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('shows tab names only on a large box, unless asked', () => {
    const { container, rerender } = render(<MiniCardBox label="Box" sections={sections} />);
    expect(container.querySelectorAll('text')).toHaveLength(0);
    rerender(<MiniCardBox label="Box" sections={sections} width={320} />);
    expect([...container.querySelectorAll('text')].map((t) => t.textContent)).toContain('Sunday');
    rerender(<MiniCardBox label="Box" sections={sections} showLabels={false} width={320} />);
    expect(container.querySelectorAll('text')).toHaveLength(0);
  });

  it('caps the cards drawn for a very full tab', () => {
    const full: CardBoxSection[] = [
      { id: 'a', label: 'A', colorId: 'day', cards: Array(50).fill({ categoryId: 'daily' }) as [] },
    ];
    const { container } = render(<MiniCardBox label="Card box" sections={full} />);
    expect(screen.getByRole('img', { name: 'Card box, 50 cards' })).toBeVisible();
    expect(container.querySelectorAll('[data-category]')).toHaveLength(BOX.maxCardsPerSection);
  });

  it("can draw a divider in a card category's color", () => {
    const { container } = render(
      <MiniCardBox
        label="Box"
        sections={[{ id: 'monthly', label: 'Monthly', colorId: 'project', cards: [] }]}
      />,
    );
    expect(container.querySelector('[data-tab] path')).toHaveAttribute(
      'fill',
      theme.categories.project.paper,
    );
  });

  it('falls back to a white divider for an unknown tab color', () => {
    const { container } = render(
      <MiniCardBox label="Box" sections={[{ id: 'x', label: 'X', colorId: 'nope', cards: [] }]} />,
    );
    expect(container.querySelector('[data-tab] path')).toHaveAttribute(
      'fill',
      theme.categories.oneTime.paper,
    );
  });

  it('is a button when selectable', async () => {
    const onSelect = vi.fn();
    render(<MiniCardBox label="Card box" sections={[]} onSelect={onSelect} />);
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

  it('opens a folder from its tab when the box is a folder picker (part 6.4)', async () => {
    const onOpenTab = vi.fn();
    render(
      <MiniCardBox
        label="Card box"
        sections={sections}
        width={340}
        geometry={tallBox(sections.length, 340)}
        onOpenTab={onOpenTab}
      />,
    );
    const box = screen.getByRole('group', { name: 'Card box' });
    // Front of the box first, named after the folder only: no card counts.
    expect(
      within(box)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Sunday', 'Next week', 'Archive']);
    await userEvent.click(screen.getByRole('button', { name: 'Next week' }));
    expect(onOpenTab).toHaveBeenCalledWith('next');
  });
});
