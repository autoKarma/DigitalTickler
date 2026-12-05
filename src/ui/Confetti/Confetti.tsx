import { useEffect, useRef } from 'react';
import { advancePieces, makePieces } from './pieces';
import styles from './Confetti.module.css';

export interface ConfettiProps {
  /** Piece colors, e.g. the card category colors. */
  colors: readonly string[];
  count?: number;
}

/**
 * A burst of confetti over the whole screen (WL 8.6). Drawn on a canvas that ignores taps;
 * it stops by itself once every piece has fallen off the screen. Leave it out for reduced
 * motion.
 */
export function Confetti({ colors, count = 140 }: ConfettiProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context) return undefined;
    const ratio = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    element.width = width * ratio;
    element.height = height * ratio;
    context.scale(ratio, ratio);
    let pieces = makePieces(count, width, height, colors);
    let last = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      pieces = advancePieces(pieces, dt);
      context.clearRect(0, 0, width, height);
      for (const p of pieces) {
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.angle);
        context.fillStyle = p.color;
        context.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
        context.restore();
      }
      const falling = pieces.some((p) => p.y < height + 20 || p.vy < 0);
      if (falling) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [colors, count]);
  return <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />;
}
