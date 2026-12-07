/**
 * Slide-to-file (11.1, D-179): a card dropped on a folder shrinks and slips behind the
 * folder's tab, then is gone. Played by dnd-kit's `DragOverlay` as its drop animation,
 * with the Web Animations API, on transform and opacity only so it stays smooth.
 */
import type { DropAnimationFunction, UniqueIdentifier } from '@dnd-kit/core';
import { motion } from '@ui/tokens/tokens';

/** As long as the other quick movements ("base"), in milliseconds. */
export const FILE_DROP_MS = Math.round(motion.duration.base * 1000);

/** How small the card is when it disappears behind the tab. */
export const FILED_SCALE = 0.25;

const EASING = `cubic-bezier(${motion.easing.exit.join(', ')})`;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const centre = (b: Box) => ({ x: b.left + b.width / 2, y: b.top + b.height / 2 });

/**
 * The keyframes: `overlay` moves dnd-kit's overlay node (which carries its position in its
 * transform) from where it is to the folder's centre; `card`, the card inside it, shrinks
 * and fades out at the end.
 */
export function fileDropKeyframes({
  from,
  to,
  transform,
}: {
  from: Box;
  to: Box;
  transform: { x: number; y: number };
}): { overlay: Keyframe[]; card: Keyframe[] } {
  const a = centre(from);
  const b = centre(to);
  const x = transform.x + b.x - a.x;
  const y = transform.y + b.y - a.y;
  return {
    overlay: [
      { transform: `translate3d(${String(transform.x)}px, ${String(transform.y)}px, 0)` },
      { transform: `translate3d(${String(x)}px, ${String(y)}px, 0)` },
    ],
    card: [
      { transform: 'scale(1)', opacity: 1, offset: 0 },
      { opacity: 1, offset: 0.6 },
      { transform: `scale(${String(FILED_SCALE)})`, opacity: 0, offset: 1 },
    ],
  };
}

type Animatable = Element & { animate?: Element['animate'] };

/**
 * The drop animation: into the folder `target()` names (read when the card is dropped), or
 * a quick fade where it is when it was dropped on no folder.
 */
export function fileDropAnimation(target: () => UniqueIdentifier | null): DropAnimationFunction {
  return async ({ dragOverlay, droppableContainers, transform }) => {
    const node = dragOverlay.node as Animatable;
    const card = (node.firstElementChild ?? node) as Animatable;
    if (typeof card.animate !== 'function') return;
    const id = target();
    const folder = id === null ? null : (droppableContainers.get(id)?.rect.current ?? null);
    const options = { duration: FILE_DROP_MS, easing: EASING, fill: 'forwards' as const };
    if (folder === null || typeof node.animate !== 'function') {
      await card.animate([{ opacity: 1 }, { opacity: 0 }], {
        ...options,
        duration: Math.round(motion.duration.fast * 1000),
      }).finished;
      return;
    }
    const frames = fileDropKeyframes({
      from: card.getBoundingClientRect(),
      to: folder,
      transform,
    });
    await Promise.all([
      node.animate(frames.overlay, options).finished,
      card.animate(frames.card, options).finished,
    ]);
  };
}

/**
 * A drop animation and the way to aim it: call `aim` with where the card was dropped
 * (null: nowhere) before dnd-kit plays `animation`.
 */
export function aimedFileDrop(): {
  animation: DropAnimationFunction;
  aim: (target: UniqueIdentifier | null) => void;
} {
  let at: UniqueIdentifier | null = null;
  return {
    animation: fileDropAnimation(() => at),
    aim: (target) => {
      at = target;
    },
  };
}
