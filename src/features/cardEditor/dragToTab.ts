/**
 * Dragging a card onto a tab (parts 3.3–3.4, D-080): the sensors and the overlay modifier
 * shared by the card editor and the Today view (D-083).
 */
import { MouseSensor, TouchSensor, useSensor, useSensors, type Modifier } from '@dnd-kit/core';
import type { MouseEvent as ReactMouseEvent, TouchEvent as ReactTouchEvent } from 'react';

/**
 * Text fields and buttons keep their own taps and clicks; a drag starts anywhere else, and
 * on anything marked `data-drag-handle` (the Today view's tap halves: a tap still taps,
 * holding picks the card up).
 */
function startsDrag(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return true;
  const control = target.closest('textarea, input, select, button, a, label, [contenteditable]');
  return control === null || control.hasAttribute('data-drag-handle');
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

/**
 * dnd-kit cancels a drag, or a press waiting to become one, when the window resizes. On a
 * phone, holding the card while typing closes the keyboard, which resizes the window: the
 * folders slid out and straight back in, and the user had to hold again (quick fix, D-178).
 * A resize now leaves the drag alone; Escape, leaving the app or the touch being cancelled
 * still cancel it. `handleCancel` is private in dnd-kit's types, so it is wrapped on the
 * prototype; dnd-kit binds it per sensor in its constructor, which picks this one up.
 */
function keepDraggingOnResize(sensor: typeof MouseSensor | typeof TouchSensor): void {
  const proto = sensor.prototype as unknown as { handleCancel: (event?: Event) => void };
  const cancel = proto.handleCancel;
  proto.handleCancel = function handleCancel(this: unknown, event?: Event) {
    if (event?.type === 'resize') return;
    cancel.call(this, event);
  };
}
keepDraggingOnResize(CardMouseSensor);
keepDraggingOnResize(CardTouchSensor);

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
