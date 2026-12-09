import { useDraggable } from '@dnd-kit/core';
import type { ReactNode } from 'react';
import { dragLabel } from '@ui/dnd/announcements';
import styles from './Today.module.css';

/** A card on the table that can be picked up (held on touch, dragged with a mouse). */
export function Draggable({
  id,
  label,
  children,
  disabled = false,
}: {
  id: string;
  /** Its name, for screen readers while it is carried (D-181). */
  label: string;
  children: ReactNode;
  /** Can't be picked up (a repeating card in an opened folder, part 6.4). */
  disabled?: boolean;
}) {
  const { setNodeRef, listeners, isDragging } = useDraggable({
    id,
    disabled,
    data: dragLabel(label),
  });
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
