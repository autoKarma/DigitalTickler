import type { DropAnimationFunction, UniqueIdentifier } from '@dnd-kit/core';
import { useReducedMotion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FILE_DROP_MS, aimedFileDrop } from './fileDrop';

export interface FileDrop<T> {
  /** For `DragOverlay`'s `dropAnimation`: none with reduced motion. */
  dropAnimation: DropAnimationFunction | null;
  /**
   * Call from `onDragEnd`, before changing anything: where the card was dropped (null:
   * nowhere) and what the folder menu showed, so it stays open while the card slides in.
   */
  dropped: (over: UniqueIdentifier | null, showing: T) => void;
  /** What the folder menu showed, while the dropped card slides into its folder; else null. */
  settling: T | null;
}

/** Slide-to-file for a screen that drags cards to folders (11.1, D-179). */
export function useFileDrop<T>(): FileDrop<T> {
  const reduced = useReducedMotion() ?? false;
  /** Where the card was dropped, read by the drop animation when it starts (not rendered). */
  const [drop] = useState(aimedFileDrop);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [settling, setSettling] = useState<T | null>(null);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  const dropped = useCallback(
    (over: UniqueIdentifier | null, showing: T) => {
      drop.aim(over);
      if (reduced || over === null) return;
      clearTimeout(timer.current);
      setSettling(showing);
      timer.current = setTimeout(() => {
        setSettling(null);
      }, FILE_DROP_MS);
    },
    [reduced, drop],
  );

  return { dropAnimation: reduced ? null : drop.animation, dropped, settling };
}
