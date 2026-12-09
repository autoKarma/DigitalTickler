import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, type ReactNode } from 'react';
import { CloseIcon } from '@ui/icons/icons';
import { transitionFor } from '@ui/motion/presets';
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

/** A short, polite status message with an optional action. */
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

  return (
    <div className={styles.toast}>
      <span className={styles.message}>{message}</span>
      {secondary !== undefined && (
        <button
          type="button"
          className={styles.action}
          onClick={() => {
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
            onAction?.();
            onDismiss();
          }}
        >
          {actionLabel}
        </button>
      )}
      <button type="button" className={styles.close} onClick={onDismiss} aria-label="Dismiss">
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
