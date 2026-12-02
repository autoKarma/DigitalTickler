import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PlusIcon } from '@ui/icons/icons';
import { Button } from './Button';

describe('Button', () => {
  it('is a plain button (not a form submit) that reacts to clicks', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>File</Button>);
    const button = screen.getByRole('button', { name: 'File' });
    expect(button).toHaveAttribute('type', 'button');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('can submit a form when asked', () => {
    render(<Button type="submit">Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('type', 'submit');
  });

  it('does nothing when disabled', async () => {
    const onClick = vi.fn();
    render(
      <Button variant="primary" disabled onClick={onClick}>
        File
      </Button>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'File' }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('supports icon-only buttons named by aria-label', () => {
    render(<Button icon={<PlusIcon />} aria-label="New card" variant="quiet" size="small" />);
    expect(screen.getByRole('button', { name: 'New card' })).toBeInTheDocument();
  });

  it('can be activated from the keyboard', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Skip</Button>);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledOnce();
  });
});
