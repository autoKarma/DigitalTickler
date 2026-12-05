/**
 * Confetti for a finished project (WL 8.6, part 6.5): pure physics, so it can be tested and
 * drawn on a canvas. Pieces burst up from the bottom corners and the middle, then flutter
 * down.
 */
export interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  width: number;
  height: number;
  color: string;
}

/** Gravity and air drag, per second. */
const GRAVITY = 900;
const DRAG = 0.9;

/** `count` pieces in the given colors, launched from below the screen. */
export function makePieces(
  count: number,
  width: number,
  height: number,
  colors: readonly string[],
  random: () => number = Math.random,
): Piece[] {
  const origins = [0.15, 0.5, 0.85];
  return Array.from({ length: count }, (_, i) => {
    const origin = origins[i % origins.length] ?? 0.5;
    const spread = (random() - 0.5) * 0.9;
    const speed = height * (1.1 + random() * 0.6);
    return {
      x: width * origin,
      y: height + 10,
      vx: Math.sin(spread) * speed * 0.6,
      vy: -Math.cos(spread) * speed,
      angle: random() * Math.PI * 2,
      spin: (random() - 0.5) * 12,
      width: 6 + random() * 6,
      height: 4 + random() * 4,
      color: colors[i % Math.max(1, colors.length)] ?? '#f2c94c',
    };
  });
}

/** The pieces `dt` seconds later. */
export function advancePieces(pieces: readonly Piece[], dt: number): Piece[] {
  const drag = Math.pow(DRAG, dt);
  return pieces.map((p) => ({
    ...p,
    x: p.x + p.vx * dt,
    y: p.y + p.vy * dt,
    vx: p.vx * drag,
    vy: p.vy * drag + GRAVITY * dt,
    angle: p.angle + p.spin * dt,
  }));
}
