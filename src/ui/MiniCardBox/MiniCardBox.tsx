import { useId } from 'react';
import { categorySwatch, type Swatch } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import { BOX, itemSpan, layoutCardBox, rimY, type CardBoxSection } from './layout';
import styles from './MiniCardBox.module.css';

export type { CardBoxSection } from './layout';

export interface MiniCardBoxProps {
  /** Accessible name, e.g. "Card box". */
  label: string;
  /** The user's dividers and the cards behind each, front of the box first. */
  sections: readonly CardBoxSection[];
  /** Width in px; height follows. */
  width?: number;
  /** Tab cut positions (e.g. 5 for fifth-cut tabs). */
  tabPositions?: number;
  /** Draw tab names. Defaults to on when the box is at least 240px wide. */
  showLabels?: boolean;
  onSelect?: (() => void) | undefined;
}

const STROKE = { vectorEffect: 'non-scaling-stroke', strokeWidth: 0.75 } as const;

/**
 * A miniature of the user's own card box, seen from the front and about 45° above
 * (D-041): dividers with staggered tabs, and card edges whose depth shows roughly how
 * many cards each tab holds.
 */
export function MiniCardBox({
  label,
  sections,
  width = 56,
  tabPositions = 5,
  showLabels,
  onSelect,
}: MiniCardBoxProps) {
  const theme = useTheme();
  const clipId = useId();
  const layout = layoutCardBox(sections, tabPositions);
  const labels = showLabels ?? width >= 240;
  const tabs: Partial<Record<string, Swatch>> = theme.tabs;
  // A divider may also borrow a card category's color (e.g. the soft white Monthly tab in
  // the first-run sample, D-072); anything unknown is drawn white.
  const tabSwatch = (colorId: string): Swatch => tabs[colorId] ?? categorySwatch(theme, colorId);

  const name =
    layout.totalCards === 0
      ? `${label}, empty`
      : `${label}, ${String(layout.totalCards)} card${layout.totalCards === 1 ? '' : 's'}`;

  const back = itemSpan(BOX.depth);
  const backRim = rimY(BOX.depth);
  const { x0, x1, frontRim, notchRadius } = BOX;
  const mid = BOX.width / 2;
  const bottom = BOX.height - 1;
  const frontPanel =
    `M${String(x0)} ${String(frontRim)} H${String(mid - notchRadius)} ` +
    `A${String(notchRadius)} ${String(notchRadius)} 0 0 0 ${String(mid + notchRadius)} ${String(frontRim)} ` +
    `H${String(x1)} V${String(bottom - 4)} Q${String(x1)} ${String(bottom)} ${String(x1 - 4)} ${String(bottom)} ` +
    `H${String(x0 + 4)} Q${String(x0)} ${String(bottom)} ${String(x0)} ${String(bottom - 4)} Z`;
  const outer = `M${String(x0)} ${String(frontRim)} L${String(back.left - BOX.wall)} ${String(backRim)} L${String(back.right + BOX.wall)} ${String(backRim)} L${String(x1)} ${String(frontRim)} Z`;
  const inner = `M${String(x0 + BOX.wall)} ${String(frontRim)} L${String(back.left)} ${String(backRim + 0.8)} L${String(back.right)} ${String(backRim + 0.8)} L${String(x1 - BOX.wall)} ${String(frontRim)} Z`;

  const svg = (
    <svg
      className={styles.svg}
      viewBox={`0 ${String(-BOX.tabHeight - 4)} ${String(BOX.width)} ${String(BOX.height + BOX.tabHeight + 4)}`}
      width={width}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}>
          <rect
            x="0"
            y={-BOX.tabHeight - 4}
            width={BOX.width}
            height={bottom + BOX.tabHeight + 4}
          />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {/* Rim of the box walls, then the shaded inside. */}
        <path d={outer} fill="var(--color-box)" />
        <path d={inner} fill="var(--color-box-shade)" />
        {layout.shapes.map((shape, index) => {
          if (shape.kind === 'card') {
            const swatch = categorySwatch(theme, shape.categoryId);
            return (
              <rect
                key={index}
                data-category={shape.categoryId}
                x={shape.x}
                y={shape.y}
                width={shape.width}
                height={shape.height}
                rx={0.8}
                fill={swatch.paper}
                stroke={swatch.edge}
                {...STROKE}
              />
            );
          }
          const swatch = tabSwatch(shape.colorId);
          const { tab } = shape;
          const maxChars = Math.max(1, Math.floor(tab.width / 2.3));
          return (
            <g key={index} data-tab={shape.sectionId}>
              <path
                d={
                  `M${String(shape.x)} ${String(shape.y + shape.height)} V${String(shape.y + 1)} ` +
                  `Q${String(shape.x)} ${String(shape.y)} ${String(shape.x + 1)} ${String(shape.y)} ` +
                  `H${String(tab.x)} V${String(tab.y + 1.2)} Q${String(tab.x)} ${String(tab.y)} ${String(tab.x + 1.2)} ${String(tab.y)} ` +
                  `H${String(tab.x + tab.width - 1.2)} Q${String(tab.x + tab.width)} ${String(tab.y)} ${String(tab.x + tab.width)} ${String(tab.y + 1.2)} ` +
                  `V${String(shape.y)} H${String(shape.x + shape.width - 1)} ` +
                  `Q${String(shape.x + shape.width)} ${String(shape.y)} ${String(shape.x + shape.width)} ${String(shape.y + 1)} ` +
                  `V${String(shape.y + shape.height)} Z`
                }
                fill={swatch.paper}
                stroke={swatch.edge}
                {...STROKE}
              />
              {labels && (
                <text
                  x={tab.x + tab.width / 2}
                  y={tab.y + BOX.tabHeight * 0.72}
                  textAnchor="middle"
                  fontSize={BOX.tabHeight * 0.62}
                  fill={swatch.ink}
                  className={styles.tabText}
                >
                  {shape.label.slice(0, maxChars)}
                </text>
              )}
            </g>
          );
        })}
        {/* Front panel with a finger notch. */}
        <path d={frontPanel} fill="var(--color-box)" />
        <path
          d={`M${String(x0)} ${String(frontRim)} H${String(mid - notchRadius)} A${String(notchRadius)} ${String(notchRadius)} 0 0 0 ${String(mid + notchRadius)} ${String(frontRim)} H${String(x1)}`}
          fill="none"
          stroke="var(--color-box-shade)"
          strokeWidth={1.2}
          vectorEffect="non-scaling-stroke"
        />
      </g>
    </svg>
  );

  return onSelect === undefined ? (
    <span className={styles.box} role="img" aria-label={name}>
      {svg}
    </span>
  ) : (
    <button type="button" className={styles.box} onClick={onSelect} aria-label={name}>
      {svg}
    </button>
  );
}
