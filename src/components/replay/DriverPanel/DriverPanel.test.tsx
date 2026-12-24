import Link from 'next/link';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { ReplayStage } from '../ReplayStage';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const timeline = decodeTimeline(sampleTimeline);

/* The whole replay screen, so the panel sits in its slot with the tower and shortcuts around it */
const renderStage = async () => {
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  render(
    <ReplayStoreProvider timeline={timeline}>
      <Capture />
      <ReplayStage
        header={<Link href="/races/2025/test">Test Grand Prix</Link>}
        raceName="Test GP"
      />
    </ReplayStoreProvider>
  );
  // The panel's code loads after the replay
  await vi.dynamicImportSettled();
  await act(async () => undefined);
  return store!;
};

const row = (name: RegExp) => screen.getByRole('button', { name });
const panel = () => screen.queryByRole('region', { name: /^Driver \d$/ });

describe('DriverPanel', () => {
  it('opens for the clicked row, switches to another and closes on the same row again', async () => {
    const store = await renderStage();
    const user = userEvent.setup();
    expect(panel()).not.toBeInTheDocument();

    await user.click(row(/Driver 2/));
    expect(panel()).toHaveAccessibleName('Driver 2');
    expect(panel()).toHaveAttribute('id', 'driver-panel');
    expect(screen.getByRole('heading', { level: 2, name: 'Driver 2' })).toBeInTheDocument();
    // A mouse click doesn't move focus into the panel, and lets go of the row so Space pauses
    expect(panel()).not.toContainElement(document.activeElement as HTMLElement);
    expect(row(/Driver 2/)).not.toHaveFocus();

    await user.click(row(/Driver 3/));
    expect(panel()).toHaveAccessibleName('Driver 3');
    expect(store.getState().pinned).toBe(3);

    await user.click(row(/Driver 3/));
    expect(panel()).not.toBeInTheDocument();
    expect(store.getState().pinned).toBeNull();
  });

  it('shows the code, team, position and tyre the tower shows', async () => {
    const store = await renderStage();
    const user = userEvent.setup();
    act(() => store.getState().seek(52));

    await user.click(row(/Driver 3/));

    const header = panel()!;
    expect(header).toHaveTextContent('D3 · Blue');
    // Driver 3 is in the pit lane at 52 s, on hards
    expect(header).toHaveTextContent('PIT');
    expect(header).toHaveTextContent('Hard tyres');

    act(() => store.getState().seek(4));
    expect(header).toHaveTextContent('Position 3');
  });

  it('closes with its Close button', async () => {
    const store = await renderStage();
    const user = userEvent.setup();
    await user.click(row(/Driver 2/));

    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(panel()).not.toBeInTheDocument();
    expect(store.getState().pinned).toBeNull();
    // A click lets go of focus rather than handing it to the row, so Space plays
    expect(row(/Driver 2/)).not.toHaveFocus();
    expect(store.getState().playing).toBe(false);
    await user.keyboard(' ');
    expect(store.getState().playing).toBe(true);
    expect(store.getState().pinned).toBeNull();
  });

  it('gives focus back to the row when its Close button is pressed with Enter', async () => {
    await renderStage();
    const user = userEvent.setup();
    row(/Driver 2/).focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(panel()).not.toBeInTheDocument();
    expect(row(/Driver 2/)).toHaveFocus();
  });

  it('takes focus when opened from the keyboard and gives it back to the row on Escape', async () => {
    await renderStage();
    const user = userEvent.setup();
    row(/Driver 2/).focus();

    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(panel()).not.toBeInTheDocument();
    expect(row(/Driver 2/)).toHaveFocus();
  });

  it('goes on from Close to the lap list with Tab', async () => {
    await renderStage();
    const user = userEvent.setup();
    row(/Driver 2/).focus();
    await user.keyboard('{Enter}');

    await user.tab();

    expect(screen.getByRole('region', { name: 'Laps' })).toHaveFocus();
  });

  it('gives focus back to the row when Close is pressed from the keyboard', async () => {
    await renderStage();
    const user = userEvent.setup();
    row(/Driver 4/).focus();
    await user.keyboard(' ');
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(panel()).not.toBeInTheDocument();
    expect(row(/Driver 4/)).toHaveFocus();
  });

  it('leaves focus alone when Escape closes it from elsewhere', async () => {
    await renderStage();
    const user = userEvent.setup();
    await user.click(row(/Driver 2/));
    const scrubber = screen.getByRole('slider', { name: 'Timeline' });
    scrubber.focus();

    await user.keyboard('{Escape}');

    expect(panel()).not.toBeInTheDocument();
    expect(scrubber).toHaveFocus();
  });

  it('lets Escape close the shortcuts list first', async () => {
    await renderStage();
    const user = userEvent.setup();
    await user.click(row(/Driver 2/));
    const shortcuts = screen.getByRole('button', { name: 'Keyboard shortcuts' });
    await user.click(shortcuts);

    await user.keyboard('{Escape}');
    expect(shortcuts).toHaveAttribute('aria-expanded', 'false');
    expect(panel()).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(panel()).not.toBeInTheDocument();
  });

  it('scrolls itself into view on phones, not on desktop', async () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
    const matchMedia = vi.spyOn(window, 'matchMedia');
    await renderStage();
    const user = userEvent.setup();

    await user.click(row(/Driver 2/));
    expect(scroll).not.toHaveBeenCalled();

    matchMedia.mockImplementation(
      query => ({ matches: true, media: query }) as unknown as MediaQueryList
    );
    await user.click(row(/Driver 3/));
    expect(scroll).toHaveBeenCalledWith({ block: 'start', behavior: 'smooth' });
    expect(scroll.mock.contexts.at(-1)).toBe(panel());

    matchMedia.mockRestore();
    scroll.mockRestore();
  });

  it('plays and pauses with Space while a mouse-opened panel stays open, then Escape closes it', async () => {
    const store = await renderStage();
    const user = userEvent.setup();
    await user.click(row(/Driver 2/));

    await user.keyboard(' ');
    expect(store.getState().playing).toBe(true);
    expect(panel()).toHaveAccessibleName('Driver 2');
    await user.keyboard(' ');
    expect(store.getState().playing).toBe(false);
    expect(panel()).toHaveAccessibleName('Driver 2');

    await user.keyboard('{Escape}');
    expect(panel()).not.toBeInTheDocument();
    // Focus wasn't in the panel, so it isn't handed to the row
    expect(row(/Driver 2/)).not.toHaveFocus();
    await user.keyboard(' ');
    expect(store.getState().playing).toBe(true);
  });

  it('lets go of the row after a touch tap too, so Space plays', async () => {
    const store = await renderStage();
    const user = userEvent.setup();

    await user.pointer({ keys: '[TouchA]', target: row(/Driver 3/) });
    expect(panel()).toHaveAccessibleName('Driver 3');
    expect(row(/Driver 3/)).not.toHaveFocus();

    await user.keyboard(' ');
    expect(store.getState().playing).toBe(true);
    expect(store.getState().pinned).toBe(3);
  });

  it('lets go of the row after a mouse click that closes the panel, so Space plays', async () => {
    const store = await renderStage();
    const user = userEvent.setup();
    await user.click(row(/Driver 2/));

    await user.click(row(/Driver 2/));
    expect(panel()).not.toBeInTheDocument();
    expect(row(/Driver 2/)).not.toHaveFocus();

    await user.keyboard(' ');
    expect(store.getState().playing).toBe(true);
    expect(store.getState().pinned).toBeNull();
  });

  it('keeps the row focused after a keyboard press that closes the panel', async () => {
    const store = await renderStage();
    const user = userEvent.setup();
    row(/Driver 2/).focus();
    await user.keyboard('{Enter}');
    row(/Driver 2/).focus();

    await user.keyboard(' ');
    expect(panel()).not.toBeInTheDocument();
    expect(row(/Driver 2/)).toHaveFocus();
    expect(store.getState().playing).toBe(false);
  });
});
