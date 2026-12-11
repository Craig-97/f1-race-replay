import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { PlaybackControls } from './PlaybackControls';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

// Lights out at 10 s, laps from 10, 40 and 70 s, Safety Car 20–30 s, 100 s long
const timeline = decodeTimeline(sampleTimeline);

const Capture = ({ onStore }: { onStore: (store: ReplayStore) => void }) => {
  onStore(useReplayStoreApi());
  return null;
};

const renderControls = () => {
  let store: ReplayStore | undefined;
  const view = render(
    <ReplayStoreProvider timeline={timeline}>
      <Capture onStore={captured => (store = captured)} />
      <PlaybackControls />
    </ReplayStoreProvider>
  );
  return { store: store!, container: view.container };
};

const scrubber = () => screen.getByRole('slider', { name: 'Timeline' });

describe('PlaybackControls', () => {
  it('opens paused at 1×, 10 s before lights out', () => {
    renderControls();

    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '1×' })).toBeChecked();
    expect(scrubber()).toHaveAttribute('aria-valuetext', 'Lap 1 of 3, Lights out in 0:10');
    expect(scrubber()).toHaveValue('0');
    // Screen readers hear the words; the visible clock is just "−0:10" (U+2212)
    expect(screen.getByText('Race clock:').parentElement).toHaveTextContent(
      'Race clock: Lights out in 0:10−0:10'
    );
    expect(screen.getByText('−0:10')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Lights out in 0:10')).toHaveClass('sr-only');
  });

  it('plays and pauses, the label swapping', async () => {
    const { store } = renderControls();

    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(store.getState().playing).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(store.getState().playing).toBe(false);
  });

  it('changes speed by click and by arrow keys', async () => {
    const { store } = renderControls();
    const user = userEvent.setup();

    await user.click(screen.getByRole('radio', { name: '30×' }));
    expect(store.getState().speed).toBe(30);
    await user.keyboard('{ArrowRight}');
    expect(store.getState().speed).toBe(60);
    expect(screen.getByRole('radio', { name: '60×' })).toBeChecked();
  });

  it('draws a tick per lap and a band per Safety Car period', () => {
    const { container } = renderControls();

    expect(container.querySelectorAll('line')).toHaveLength(3);
    const band = container.querySelector('.bg-flag-yellow') as HTMLElement;
    expect(band.style.left).toBe('20%');
    expect(band.style.width).toBe('10%');
  });

  it('seeks by keys on the scrubber: 10 s, a lap, either end', async () => {
    const { store } = renderControls();
    const { clock } = store.getState();
    const user = userEvent.setup();
    scrubber().focus();

    await user.keyboard('{ArrowRight}{ArrowUp}');
    expect(clock.get()).toBe(20);
    await user.keyboard('{ArrowLeft}');
    expect(clock.get()).toBe(10);
    await user.keyboard('{PageUp}');
    expect(clock.get()).toBe(40);
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
    expect(clock.get()).toBe(70);
    await user.keyboard('{PageDown}');
    expect(clock.get()).toBe(40);
    await user.keyboard('{End}');
    expect(clock.get()).toBe(100);
    await user.keyboard('{Home}');
    expect(clock.get()).toBe(0);
  });

  it('reads the lap and race clock as its value, following the clock', async () => {
    const { store } = renderControls();

    act(() => store.getState().seek(52));

    expect(scrubber()).toHaveValue('52');
    expect(scrubber()).toHaveAttribute('aria-valuetext', 'Lap 2 of 3, 0:00:42');
    // Motion writes the clock text on its next frame
    expect(await screen.findAllByText('0:00:42')).toHaveLength(2);
  });

  it('moves the race clock with playback, without the store', async () => {
    const { store } = renderControls();

    act(() => store.getState().clock.set(75.4));

    expect(await screen.findAllByText('0:01:05')).toHaveLength(2);
  });

  it('seeks where the scrubber is dragged to', () => {
    const { store } = renderControls();

    fireEvent.change(scrubber(), { target: { value: '25' } });

    expect(store.getState().clock.get()).toBe(25);
    expect(store.getState().tower.trackStatus).toBe('sc');
  });

  it('offers a replay from the start at the end', async () => {
    const { store } = renderControls();
    act(() => store.getState().seek(100));

    await userEvent.click(screen.getByRole('button', { name: 'Replay from start' }));

    expect(store.getState().playing).toBe(true);
    expect(store.getState().clock.get()).toBe(0);
  });
});
