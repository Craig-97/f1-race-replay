import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from './Button';
import { buttonVariants } from './buttonVariants';

describe('Button', () => {
  it('is a plain button by default, so it never submits a form by accident', () => {
    render(<Button>Try again</Button>);
    expect(screen.getByRole('button', { name: 'Try again' })).toHaveAttribute('type', 'button');
  });

  it('runs its click handler', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Try again</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("doesn't run its click handler when disabled", async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Play
      </Button>
    );
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('buttonVariants', () => {
  it('lets a passed class override the size', () => {
    const classes = buttonVariants({ size: 'md', className: 'h-14' });
    expect(classes).toContain('h-14');
    expect(classes).not.toContain('h-11');
  });

  it('styles the primary variant differently from the default', () => {
    expect(buttonVariants({ variant: 'primary' })).not.toBe(buttonVariants());
  });
});
