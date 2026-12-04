import { Activity } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { animate, useReducedMotion } from 'motion/react';
import { TabNav } from './TabNav';

vi.mock('motion/react', async importActual => {
  return { ...(await importActual<object>()), animate: vi.fn(), useReducedMotion: vi.fn() };
});

const TABS = [
  { key: 'one', href: '/one', label: 'One' },
  { key: 'two', href: '/two', label: 'Two' },
  { key: 'three', href: '/three', label: 'Three' }
];

const tabs = (active: string, { mode = 'visible' }: { mode?: 'visible' | 'hidden' } = {}) => (
  <Activity mode={mode}>
    <TabNav aria-label="Numbers" tabs={TABS} active={active} tabClassName="w-20" />
  </Activity>
);

const link = (name: string) => screen.getByRole('link', { name });

// Where the underline has been put at once (an animation is mocked, so it doesn't move it)
const underline = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('[aria-hidden="true"] > [style]')!;

// Where the underline was last told to slide to
const slidTo = () => vi.mocked(animate).mock.lastCall?.[1];

// jsdom can't navigate; Next's router would
const stopNavigation = (event: MouseEvent) => event.preventDefault();

describe('TabNav', () => {
  beforeEach(() => {
    vi.mocked(animate).mockClear();
    vi.mocked(useReducedMotion).mockReturnValue(false);
    document.addEventListener('click', stopNavigation);
  });

  afterEach(() => {
    document.removeEventListener('click', stopNavigation);
  });

  it('starts under the tab on screen without sliding', async () => {
    const { container } = render(tabs('two'));
    expect(link('Two')).toHaveAttribute('aria-current', 'page');
    await vi.waitFor(() => expect(underline(container).style.transform).toBe('translateX(100%)'));
    expect(animate).not.toHaveBeenCalled();
  });

  it('slides to a clicked tab before the page changes', async () => {
    render(tabs('one'));
    await userEvent.click(link('Three'));
    expect(slidTo()).toBe('200%');
    expect(link('Three')).toHaveClass('text-text');
    expect(link('One')).toHaveAttribute('aria-current', 'page');
  });

  it.each([{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }])(
    'stays put for a click that opens elsewhere (%o)',
    init => {
      render(tabs('one'));
      fireEvent.click(link('Three'), init);
      expect(animate).not.toHaveBeenCalled();
      expect(link('One')).toHaveClass('text-text');
    }
  );

  // Back and Forward, in a layout the tabs share
  it('slides when the tab on screen changes, even after a click', async () => {
    const { rerender } = render(tabs('one'));
    await userEvent.click(link('Two'));
    rerender(tabs('two'));
    rerender(tabs('one'));
    expect(slidTo()).toBe('0%');
    expect(link('One')).toHaveClass('text-text');
    expect(link('Two')).toHaveClass('text-muted');
    rerender(tabs('three'));
    expect(slidTo()).toBe('200%');
    expect(link('Three')).toHaveAttribute('aria-current', 'page');
  });

  it('jumps, rather than slides, when it is shown again', async () => {
    const { container, rerender } = render(tabs('one'));
    rerender(tabs('one', { mode: 'hidden' }));
    rerender(tabs('three', { mode: 'hidden' }));
    rerender(tabs('three'));
    expect(animate).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(underline(container).style.transform).toBe('translateX(200%)'));
  });

  it('always jumps with reduced motion', async () => {
    vi.mocked(useReducedMotion).mockReturnValue(true);
    const { container, rerender } = render(tabs('one'));
    await userEvent.click(link('Two'));
    await vi.waitFor(() => expect(underline(container).style.transform).toBe('translateX(100%)'));
    rerender(tabs('three'));
    await vi.waitFor(() => expect(underline(container).style.transform).toBe('translateX(200%)'));
    expect(animate).not.toHaveBeenCalled();
  });
});
