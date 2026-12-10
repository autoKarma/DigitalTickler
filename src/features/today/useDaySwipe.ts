/**
 * Swiping Today sideways to the day before or after (part 13.5, D-198, D-200). A finger
 * swipe only: the mouse drags cards. Swiping left shows the next day, right the day before,
 * with the same rule as swiping a toast away (D-196). Mostly up or down is left to the
 * page's scrolling, and holding a card still picks it up (its hold starts before a swipe).
 */
import { useRef, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import { SWIPE_START, swipeDismisses } from '@ui/Toast/swipe';

interface Press {
  id: number;
  x: number;
  y: number;
  /** Became a sideways swipe. */
  swiping: boolean;
  /** Turned out to be a scroll or a card being carried: ignored to the end. */
  ignored: boolean;
  lastX: number;
  lastT: number;
  velocity: number;
}

/** How much a swipe past the first or last day still moves, as a share of the finger's. */
const RESIST = 0.25;

export interface DaySwipe {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
  onClickCapture: (event: MouseEvent<HTMLElement>) => void;
}

/**
 * `content` follows the finger. `go(step)` is called with +1 (swiped left: the next day) or
 * -1; `can(step)` says whether that day is in reach. `busy()`: a card is being carried.
 */
export function useDaySwipe(
  content: RefObject<HTMLElement | null>,
  go: (step: 1 | -1) => void,
  can: (step: 1 | -1) => boolean,
  busy: () => boolean,
): DaySwipe {
  const press = useRef<Press | null>(null);
  /** A press that became a swipe doesn't also tap what it started on. */
  const swiped = useRef(false);

  const follow = (dx: number) => {
    const element = content.current;
    if (!element) return;
    element.style.setProperty('transition', 'none');
    element.style.setProperty('transform', dx === 0 ? '' : `translateX(${String(dx)}px)`);
  };
  const settle = () => {
    const element = content.current;
    if (!element) return;
    element.style.setProperty('transition', 'transform 160ms ease-out');
    element.style.setProperty('transform', '');
  };

  const end = (event: PointerEvent<HTMLElement>, cancelled: boolean) => {
    const current = press.current;
    if (current?.id !== event.pointerId) return;
    press.current = null;
    if (!current.swiping || current.ignored) return;
    swiped.current = true;
    window.setTimeout(() => {
      swiped.current = false;
    }, 0);
    const dx = event.clientX - current.x;
    const step: 1 | -1 = dx < 0 ? 1 : -1;
    const width = content.current?.getBoundingClientRect().width ?? window.innerWidth;
    if (!cancelled && can(step) && swipeDismisses(dx, current.velocity, width)) {
      follow(0);
      go(step);
    } else {
      settle();
    }
  };

  return {
    onPointerDown: (event) => {
      if (event.pointerType === 'mouse' || !event.isPrimary) return;
      press.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        swiping: false,
        ignored: false,
        lastX: event.clientX,
        lastT: event.timeStamp,
        velocity: 0,
      };
    },
    onPointerMove: (event) => {
      const current = press.current;
      if (current?.id !== event.pointerId || current.ignored) return;
      if (busy()) {
        current.ignored = true;
        if (current.swiping) settle();
        return;
      }
      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      if (!current.swiping) {
        if (Math.abs(dy) > SWIPE_START && Math.abs(dy) >= Math.abs(dx)) {
          current.ignored = true;
          return;
        }
        if (Math.abs(dx) <= SWIPE_START) return;
        current.swiping = true;
      }
      const dt = event.timeStamp - current.lastT;
      if (dt > 0) current.velocity = ((event.clientX - current.lastX) / dt) * 1000;
      current.lastX = event.clientX;
      current.lastT = event.timeStamp;
      const step: 1 | -1 = dx < 0 ? 1 : -1;
      follow(can(step) ? dx : dx * RESIST);
    },
    onPointerUp: (event) => {
      end(event, false);
    },
    onPointerCancel: (event) => {
      end(event, true);
    },
    onClickCapture: (event) => {
      if (!swiped.current) return;
      event.stopPropagation();
      event.preventDefault();
    },
  };
}
