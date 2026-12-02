import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createTheme } from '@ui/theme/theme';
import { TabDivider } from './TabDivider';

const theme = createTheme();

describe('TabDivider', () => {
  it('shows its label in its color family', () => {
    const { container } = render(<TabDivider label="Monday" colorId="day" />);
    expect(screen.getByText('Monday')).toBeVisible();
    const root = container.firstElementChild as HTMLElement;
    expect(root.style.getPropertyValue('--swatch-paper')).toBe(theme.tabs.day.paper);
  });

  it('is a plain label unless it can be selected', () => {
    render(<TabDivider label="Archive" colorId="archive" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('is a toggle button when selectable and reports whether it is open', async () => {
    const onSelect = vi.fn();
    render(<TabDivider label="Next week" colorId="future" active onSelect={onSelect} />);
    const tab = screen.getByRole('button', { name: 'Next week' });
    expect(tab).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(tab);
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('staggers the tab across positions and clamps out-of-range positions', () => {
    const offset = (position: number) => {
      const { container, unmount } = render(
        <TabDivider label="x" colorId="future" position={position} positions={5} />,
      );
      const value = (container.firstElementChild as HTMLElement).style.getPropertyValue(
        '--tab-offset',
      );
      unmount();
      return value;
    };
    expect(offset(0)).toBe('0%');
    expect(offset(4)).toBe(offset(99));
    expect(offset(-3)).toBe('0%');
    expect(parseFloat(offset(2))).toBeGreaterThan(0);
    expect(parseFloat(offset(2))).toBeLessThan(parseFloat(offset(4)));
  });
});
