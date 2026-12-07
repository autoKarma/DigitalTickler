import { describe, expect, it, vi } from 'vitest';
import {
  FILE_DROP_MS,
  FILED_SCALE,
  aimedFileDrop,
  fileDropAnimation,
  fileDropKeyframes,
} from './fileDrop';

const box = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  width,
  height,
});

describe('fileDropKeyframes (11.1, D-179)', () => {
  it('slides the carried card from where it is to the folder’s centre', () => {
    const { overlay } = fileDropKeyframes({
      from: box(100, 300, 120, 80),
      to: box(260, 120, 100, 40),
      transform: { x: 50, y: 60 },
    });
    // Centres: from (160, 340), to (310, 140): 150 right, 200 up.
    expect(overlay).toEqual([
      { transform: 'translate3d(50px, 60px, 0)' },
      { transform: 'translate3d(200px, -140px, 0)' },
    ]);
  });

  it('shrinks the card and lets it fade only at the end, as it slips behind the tab', () => {
    const { card } = fileDropKeyframes({
      from: box(0, 0, 120, 80),
      to: box(0, 0, 100, 40),
      transform: { x: 0, y: 0 },
    });
    expect(card).toEqual([
      { transform: 'scale(1)', opacity: 1, offset: 0 },
      { opacity: 1, offset: 0.6 },
      { transform: `scale(${String(FILED_SCALE)})`, opacity: 0, offset: 1 },
    ]);
  });

  it('lasts as long as the other quick movements', () => {
    expect(FILE_DROP_MS).toBe(220);
  });
});

function animatable(rect = box(100, 300, 120, 80)) {
  const finished = Promise.resolve();
  const child = {
    getBoundingClientRect: () => rect,
    animate: vi.fn(() => ({ finished })),
  };
  const node = {
    firstElementChild: child,
    getBoundingClientRect: () => rect,
    animate: vi.fn(() => ({ finished })),
  };
  return { node, child };
}

const args = (node: unknown, folder: ReturnType<typeof box> | null) =>
  ({
    dragOverlay: { node, rect: box(100, 300, 120, 80) },
    droppableContainers: {
      get: (id: string) =>
        id === 'nextWeek' && folder ? { rect: { current: folder } } : undefined,
    },
    transform: { x: 0, y: 0, scaleX: 1, scaleY: 1 },
  }) as unknown as Parameters<NonNullable<ReturnType<typeof fileDropAnimation>>>[0];

describe('fileDropAnimation', () => {
  it('animates the carried card into the folder it was dropped on', async () => {
    const { node, child } = animatable();
    const animation = fileDropAnimation(() => 'nextWeek');
    await animation(args(node, box(260, 120, 100, 40)));
    expect(node.animate).toHaveBeenCalledWith(
      [{ transform: 'translate3d(0px, 0px, 0)' }, { transform: 'translate3d(150px, -200px, 0)' }],
      expect.objectContaining({ duration: FILE_DROP_MS, fill: 'forwards' }),
    );
    expect(child.animate).toHaveBeenCalledOnce();
  });

  it('fades the card out where it is when it was dropped on no folder', async () => {
    const { node, child } = animatable();
    await fileDropAnimation(() => null)(args(node, null));
    expect(node.animate).not.toHaveBeenCalled();
    expect(child.animate).toHaveBeenCalledWith(
      [{ opacity: 1 }, { opacity: 0 }],
      expect.objectContaining({ fill: 'forwards' }),
    );
  });

  it('does nothing where the browser can’t animate (no Web Animations)', async () => {
    const node = { firstElementChild: { getBoundingClientRect: () => box(0, 0, 1, 1) } };
    await expect(
      fileDropAnimation(() => 'nextWeek')(args(node, box(0, 0, 1, 1))),
    ).resolves.toBeUndefined();
  });
});

describe('aimedFileDrop', () => {
  it('slides into the folder it was last aimed at', async () => {
    const { node } = animatable();
    const drop = aimedFileDrop();
    drop.aim('nextWeek');
    await drop.animation(args(node, box(260, 120, 100, 40)));
    expect(node.animate).toHaveBeenCalledOnce();
    drop.aim(null);
    await drop.animation(args(node, box(260, 120, 100, 40)));
    expect(node.animate).toHaveBeenCalledOnce();
  });
});
