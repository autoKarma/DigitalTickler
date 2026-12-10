import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { CloseIcon } from '@ui/icons/icons';
import { transitionFor } from '@ui/motion/presets';
import { SWIPE_START, swipeDismisses } from './swipe';
import styles from './Toast.module.css';

export interface ToastAction {
  label: string;
  onAction: () => void;
}

export interface ToastProps {
  message: ReactNode;
  /** Optional single action, e.g. "Undo". */
  actionLabel?: string | undefined;
  onAction?: (() => void) | undefined;
  /**
   * An optional second action, shown before the first, e.g. "Follow up" before "Undo"
   * (D-193). The first action keeps its place at the end, next to the close button.
   */
  secondary?: ToastAction | undefined;
  /** Called when the toast closes itself, its close button is pressed or its action runs. */
  onDismiss: () => void;
  /** Auto-dismiss after this many ms; 0 keeps it open. */
  duration?: number;
}

/** How long a swiped toast takes to slide off (ms). */
const AWAY_MS = 180;

/**
 * A short, polite status message with up to two actions. A sideways swipe closes it early
 * (13.2); a short one springs back. The close button stays for keyboard and mouse.
 */
export function Toast({
  message,
  actionLabel,
  onAction,
  secondary,
  onDismiss,
  duration = 5000,
}: ToastProps) {
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (duration <= 0) return undefined;
    const timer = window.setTimeout(() => {
      dismissRef.current();
    }, duration);
    return () => {
      window.clearTimeout(timer);
    };
  }, [duration]);

  const reduced = useReducedMotion() ?? false;
  /**
   * Moves the toast `dx` px sideways, fading as it goes. Plain styles, not Framer Motion
   * values, which would add ~7 KB to the first load (D-180, D-196). `settle` eases it there.
   */
  const place = (dx: number, settle?: 'back' | 'away') => {
    const el = element.current;
    if (!el) return;
    el.style.transition =
      settle === 'back'
        ? 'transform 220ms cubic-bezier(0.2, 0.9, 0.3, 1.15), opacity 220ms ease-out'
        : settle === 'away'
          ? `transform ${String(AWAY_MS)}ms ease-in, opacity ${String(AWAY_MS)}ms ease-in`
          : 'none';
    el.style.transform = dx === 0 ? '' : `translateX(${String(dx)}px)`;
    el.style.opacity = dx === 0 ? '' : String(Math.max(0.2, 1 - Math.abs(dx) / 300));
  };
  /** A swipe just ended: the tap that ends it must not also press a button. */
  const dragged = useRef(false);
  const element = useRef<HTMLDivElement>(null);
  /** The pointer being followed, from where it went down, and its last speed (px/s). */
  const pointer = useRef<{
    id: number;
    x: number;
    y: number;
    lastX: number;
    lastT: number;
    velocity: number;
    swiping: boolean;
  } | null>(null);

  // Plain pointer events: Framer Motion's drag would add to the first load (D-180, D-196).
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const { pointerId: id, clientX: px, clientY: py, timeStamp } = event;
    pointer.current = {
      id,
      x: px,
      y: py,
      lastX: px,
      lastT: timeStamp,
      velocity: 0,
      swiping: false,
    };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const p = pointer.current;
    if (p?.id !== event.pointerId) return;
    const dx = event.clientX - p.x;
    if (!p.swiping) {
      if (Math.abs(dx) < SWIPE_START) return;
      // Mostly up or down: not a swipe (the page scrolls instead).
      if (Math.abs(event.clientY - p.y) > Math.abs(dx)) {
        pointer.current = null;
        return;
      }
      p.swiping = true;
      dragged.current = true;
      // Keep the pointer, so the swipe goes on past the toast's edge, and a button where it
      // started isn't pressed when it lets go.
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const dt = event.timeStamp - p.lastT;
    if (dt > 0) p.velocity = ((event.clientX - p.lastX) / dt) * 1000;
    p.lastX = event.clientX;
    p.lastT = event.timeStamp;
    place(dx);
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const p = pointer.current;
    if (p?.id !== event.pointerId) return;
    pointer.current = null;
    if (!p.swiping) return;
    // The click that may follow this pointer-up comes first.
    window.setTimeout(() => {
      dragged.current = false;
    }, 0);
    const offset = event.clientX - p.x;
    const width = element.current?.offsetWidth ?? 0;
    if (!swipeDismisses(offset, p.velocity, width)) {
      place(0, 'back');
      return;
    }
    if (reduced) {
      dismissRef.current();
      return;
    }
    const away = Math.sign(offset) * (window.innerWidth || 400);
    place(away, 'away');
    window.setTimeout(() => {
      dismissRef.current();
    }, AWAY_MS);
  };

  return (
    <div
      ref={element}
      className={styles.toast}
      data-swipe
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={(event) => {
        if (pointer.current?.swiping) place(0, 'back');
        if (event.pointerId === pointer.current?.id) pointer.current = null;
      }}
    >
      <span className={styles.message}>{message}</span>
      {secondary !== undefined && (
        <button
          type="button"
          className={styles.action}
          onClick={() => {
            if (dragged.current) return;
            secondary.onAction();
            onDismiss();
          }}
        >
          {secondary.label}
        </button>
      )}
      {actionLabel !== undefined && (
        <button
          type="button"
          className={styles.action}
          onClick={() => {
            if (dragged.current) return;
            onAction?.();
            onDismiss();
          }}
        >
          {actionLabel}
        </button>
      )}
      <button
        type="button"
        className={styles.close}
        onClick={() => {
          if (!dragged.current) onDismiss();
        }}
        aria-label="Dismiss"
      >
        <CloseIcon size={18} />
      </button>
    </div>
  );
}

export interface ToastRegionProps {
  /** The toast to show, or null. Keyed so a new toast animates in. */
  toast: (ToastProps & { id: string | number }) | null;
}

/**
 * Fixed bottom-center slot that animates toasts in and out. It is the live region, always
 * there, so screen readers announce each new message (one added with its message is often
 * missed, D-181).
 */
export function ToastRegion({ toast }: ToastRegionProps) {
  const reduced = useReducedMotion() ?? false;
  return (
    <div className={styles.region} role="status" aria-live="polite">
      {/* A toast replacing another takes its place; the old one fades out on top of it. */}
      <AnimatePresence mode="popLayout">
        {toast !== null && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={transitionFor('base', 'enter', reduced)}
          >
            <PresentToast {...toast} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** A toast that, while fading out, is hidden from screen readers and can't be pressed. */
function PresentToast(props: ToastProps) {
  const present = useIsPresent();
  return (
    // React 18 sets `inert` only from a string (an empty one means on).
    <div aria-hidden={present ? undefined : true} {...(present ? {} : { inert: '' as never })}>
      <Toast {...props} />
    </div>
  );
}
