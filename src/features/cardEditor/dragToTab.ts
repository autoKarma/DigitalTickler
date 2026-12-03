/**
 * Dragging a card onto a tab (parts 3.3–3.4, D-080): the sensors and the overlay modifier
 * shared by the card editor and the Today view's reschedule panel.
 */
import { MouseSensor, TouchSensor, useSensor, useSensors, type Modifier } from '@dnd-kit/core';
import type { MouseEvent as ReactMouseEvent, TouchEvent as ReactTouchEvent } from 'react';

/** Text fields and buttons keep their own taps and clicks; a drag starts anywhere else. */
function startsDrag(target: EventTarget | null): boolean {
  return !(
    target instanceof Element &&
    target.closest('textarea, input, select, button, a, label, [contenteditable]') !== null
  );
}

class CardMouseSensor extends MouseSensor {
  static override activators = [
    {
      eventName: 'onMouseDown' as const,
      handler: ({ nativeEvent }: ReactMouseEvent) =>
        nativeEvent.button === 0 && startsDrag(nativeEvent.target),
    },
  ];
}

class CardTouchSensor extends TouchSensor {
  static override activators = [
    {
      eventName: 'onTouchStart' as const,
      handler: ({ nativeEvent }: ReactTouchEvent) => startsDrag(nativeEvent.target),
    },
  ];
}

export const CARD_DRAG_ID = 'card';

/** Where the drag started, in viewport coordinates. */
function startPoint(event: Event | null): { x: number; y: number } | null {
  if (event instanceof MouseEvent) return { x: event.clientX, y: event.clientY };
  if (typeof TouchEvent !== 'undefined' && event instanceof TouchEvent) {
    const touch = event.touches[0] ?? event.changedTouches[0];
    return touch ? { x: touch.clientX, y: touch.clientY } : null;
  }
  return null;
}

/** Keeps the little card centred under the finger or pointer while it is carried. */
export const centreUnderPointer: Modifier = ({
  activatorEvent,
  activeNodeRect,
  overlayNodeRect,
  transform,
}) => {
  const start = startPoint(activatorEvent);
  if (!start || !activeNodeRect || !overlayNodeRect) return transform;
  return {
    ...transform,
    x: transform.x + start.x - activeNodeRect.left - overlayNodeRect.width / 2,
    y: transform.y + start.y - activeNodeRect.top - overlayNodeRect.height / 2,
  };
};

/** Mouse drags start after 6 px; touch drags after a 180 ms press, so scrolling still works. */
export function useCardSensors() {
  return useSensors(
    useSensor(CardMouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(CardTouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
  );
}
