import { useDraggable } from '@dnd-kit/core';
import type { ReactNode } from 'react';
import styles from './Today.module.css';

/** A card on the table that can be picked up (held on touch, dragged with a mouse). */
export function Draggable({ id, children }: { id: string; children: ReactNode }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id });
  return (
    <div
      ref={setNodeRef}
      className={styles.draggable}
      data-dragging={isDragging || undefined}
      {...listeners}
    >
      {children}
    </div>
  );
}
