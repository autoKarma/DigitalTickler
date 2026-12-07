import { DndContext, useDraggable } from '@dnd-kit/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCardSensors } from './dragToTab';

function Card() {
  const { attributes, listeners, setNodeRef } = useDraggable({ id: 'card' });
  return (
    <div ref={setNodeRef} {...attributes} {...listeners}>
      Card
    </div>
  );
}

function Board(props: {
  onDragStart: () => void;
  onDragCancel: () => void;
  onDragEnd: () => void;
}) {
  return (
    <DndContext sensors={useCardSensors()} {...props}>
      <Card />
    </DndContext>
  );
}

function setup() {
  const handlers = { onDragStart: vi.fn(), onDragCancel: vi.fn(), onDragEnd: vi.fn() };
  render(<Board {...handlers} />);
  return { ...handlers, card: screen.getByText('Card') };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('carrying a card while the window resizes (quick fix, D-178)', () => {
  it('keeps the drag going when the window resizes (the phone keyboard closing)', () => {
    const { card, onDragStart, onDragCancel, onDragEnd } = setup();
    fireEvent.mouseDown(card, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.mouseMove(document, { clientX: 30, clientY: 30 });
    expect(onDragStart).toHaveBeenCalledOnce();

    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(onDragCancel).not.toHaveBeenCalled();

    fireEvent.mouseUp(document, { clientX: 40, clientY: 40 });
    expect(onDragEnd).toHaveBeenCalledOnce();
  });

  it('still starts a held touch after a resize during the hold', () => {
    vi.useFakeTimers();
    const { card, onDragStart, onDragCancel } = setup();
    fireEvent.touchStart(card, { touches: [{ clientX: 10, clientY: 10 }] });
    act(() => {
      window.dispatchEvent(new Event('resize'));
      vi.advanceTimersByTime(200);
    });
    expect(onDragStart).toHaveBeenCalledOnce();
    expect(onDragCancel).not.toHaveBeenCalled();
  });

  it('still cancels on Escape', () => {
    const { card, onDragStart, onDragCancel } = setup();
    fireEvent.mouseDown(card, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.mouseMove(document, { clientX: 30, clientY: 30 });
    expect(onDragStart).toHaveBeenCalledOnce();
    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    expect(onDragCancel).toHaveBeenCalledOnce();
  });
});
