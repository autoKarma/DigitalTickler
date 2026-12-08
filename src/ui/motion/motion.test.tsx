import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { motion as motionTokens } from '@ui/tokens/tokens';
import { MotionCard } from './MotionCard';
import { fileVariants, liftVariants, settle, transitionFor } from './presets';

describe('motion presets', () => {
  it('takes durations and easings from the motion tokens', () => {
    expect(transitionFor('base')).toEqual({
      duration: motionTokens.duration.base,
      ease: [...motionTokens.easing.standard],
    });
    expect(transitionFor('slow', 'exit')).toMatchObject({ duration: motionTokens.duration.slow });
  });

  it('turns every animation into an instant change with reduced motion', () => {
    expect(transitionFor('slow', 'exit', true)).toEqual({ duration: 0 });
    expect(settle(true)).toEqual({ duration: 0 });
  });

  it('sets a card down quickly and softly, with no bounce (11.1, D-179)', () => {
    expect(settle()).toEqual({ duration: 0.22, ease: [0.2, 0, 0, 1] });
  });

  it('lifts a card up and slightly larger, and files it toward a target', () => {
    expect(liftVariants.lifted).toMatchObject({ y: -8, scale: 1.03 });
    const filed = fileVariants.filed as (t: unknown) => Record<string, number>;
    expect(filed({ x: 120, y: -40 })).toMatchObject({ x: 120, y: -40, opacity: 0 });
    expect(filed(undefined)).toMatchObject({ x: 0, y: 0 });
  });
});

describe('MotionCard', () => {
  it('renders its card and exposes its motion state', () => {
    const { rerender } = render(
      <MotionCard>
        <p>Water plants</p>
      </MotionCard>,
    );
    const wrapper = screen.getByText('Water plants').parentElement;
    expect(wrapper).toHaveAttribute('data-motion-state', 'resting');

    rerender(
      <MotionCard state="lifted" layoutId="card-1">
        <p>Water plants</p>
      </MotionCard>,
    );
    expect(wrapper).toHaveAttribute('data-motion-state', 'lifted');

    rerender(
      <MotionCard state="filed" fileTo={{ x: 10, y: 10 }}>
        <p>Water plants</p>
      </MotionCard>,
    );
    expect(screen.getByText('Water plants').parentElement).toHaveAttribute(
      'data-motion-state',
      'filed',
    );
  });
});
