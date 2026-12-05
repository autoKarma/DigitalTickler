import { hrefForCard } from '@app/router';
import type { Card } from '@domain/model';
import type { TodayCardProps } from './TodayCard';

/** A subtask card's project, for the tag that names and opens it (D-117). */
export function projectTag(card: Card, cards: readonly Card[]): TodayCardProps['project'] {
  if (card.projectId === null) return undefined;
  const project = cards.find((c) => c.id === card.projectId);
  if (!project) return undefined;
  return {
    title: project.title,
    categoryId: project.categoryId,
    color: project.color,
    onOpen: () => {
      window.location.hash = hrefForCard(project.id);
    },
  };
}
