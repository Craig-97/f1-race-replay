import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { decodeTimeline, ReplayTimeline, towerAt } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { Scrubber } from './Scrubber';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const renderScrubber = (changes: Partial<ReplayTimeline> = {}) => {
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  const view = render(
    <ReplayStoreProvider timeline={decodeTimeline({ ...sampleTimeline, ...changes })}>
      <Scrubber />
      <Capture />
    </ReplayStoreProvider>
  );
  return { ...view, store: store! };
};

const slider = () => screen.getByRole('slider', { name: 'Timeline' });

describe('Scrubber', () => {
  it('spans the whole replay, so both ends can be reached', () => {
    renderScrubber();

    expect(slider()).toHaveAttribute('min', '0');
    expect(slider()).toHaveAttribute('max', '100');
  });

  it('reads the lap and race clock at the very start and the very end', () => {
    const { store } = renderScrubber();
    expect(slider()).toHaveAttribute('aria-valuetext', 'Lap 1 of 3, Lights out in 0:10');

    act(() => store.getState().seek(100));

    expect(slider()).toHaveAttribute('aria-valuetext', 'Lap 3 of 3, 0:01:30');
    expect(slider()).toHaveValue('100');
  });

  it('colours Safety Car and VSC yellow and a red flag red, each at its own place', () => {
    const { container } = renderScrubber({
      trackStatus: [
        [200, 300, 'sc'],
        [400, 600, 'red'],
        [700, 705, 'vsc']
      ]
    });

    const yellow = container.querySelectorAll<HTMLElement>('.bg-flag-yellow');
    const red = container.querySelectorAll<HTMLElement>('.bg-flag-red');
    expect([...yellow].map(band => band.style.left)).toEqual(['20%', '70%']);
    expect(red).toHaveLength(1);
    expect(red[0].style.left).toBe('40%');
    expect(red[0].style.width).toBe('20%');
    // A 0.5 s VSC is under 1% of the bar: it keeps a minimum width so it can still be seen
    expect(yellow[1]).toHaveClass('min-w-1');
  });

  it('holds its value and value text during playback, then reports where it paused', () => {
    const { store } = renderScrubber();

    act(() => {
      store.getState().play();
      store.getState().clock.set(52);
      store.getState().syncTower(towerAt(store.getState().timeline, 52));
    });
    expect(slider()).toHaveValue('0');
    expect(slider()).toHaveAttribute('aria-valuetext', 'Lap 1 of 3, Lights out in 0:10');

    act(() => store.getState().pause());

    expect(slider()).toHaveValue('52');
    expect(slider()).toHaveAttribute('aria-valuetext', 'Lap 2 of 3, 0:00:42');
  });

  it('updates on a key step during playback', () => {
    const { store } = renderScrubber();
    act(() => {
      store.getState().play();
      store.getState().clock.set(42);
    });

    fireEvent.keyDown(slider(), { key: 'ArrowRight' });

    expect(store.getState().playing).toBe(true);
    expect(slider()).toHaveValue('52');
    expect(slider()).toHaveAttribute('aria-valuetext', 'Lap 2 of 3, 0:00:42');
  });

  it('moves the drawn playhead with the clock, without the store', async () => {
    const { store, container } = renderScrubber();
    const playhead = container.querySelector<HTMLElement>('[data-playhead]')!;

    act(() => {
      store.getState().play();
      store.getState().clock.set(75);
    });

    await waitFor(() => expect(playhead.style.transform).toBe('translateX(75%)'));
  });

  it.each(['contextMenu', 'blur'] as const)('lets go when the release is lost to %s', type => {
    const { store } = renderScrubber();
    act(() => store.getState().play());
    fireEvent.pointerDown(slider(), { button: 0 });

    fireEvent[type](window);

    expect(store.getState().scrubbing).toBe(false);
  });

  it('does not take hold on Ctrl + click, which opens a menu', () => {
    const { store } = renderScrubber();

    fireEvent.pointerDown(slider(), { button: 0, ctrlKey: true });

    expect(store.getState().scrubbing).toBe(false);
  });

  it('holds the clock while the pointer holds it, and lets go on release', () => {
    const { store } = renderScrubber();
    act(() => store.getState().play());

    fireEvent.pointerDown(slider(), { button: 0 });
    expect(store.getState()).toMatchObject({ playing: true, scrubbing: true });

    fireEvent.pointerUp(window);
    expect(store.getState()).toMatchObject({ playing: true, scrubbing: false });
  });

  describe('with a bar 1000 px long', () => {
    // 0.1 s of the replay a pixel, from 3 px in; the bar's middle is 22 px down
    beforeEach(() => {
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: 0, y: 0, width: 1006, height: 44 })
      );
    });
    afterEach(() => vi.restoreAllMocks());

    const at = (seconds: number, y = 22) => ({
      clientX: 3 + seconds * 10,
      clientY: y,
      pointerId: 1,
      pointerType: 'mouse',
      button: 0
    });
    const preview = () => document.querySelector('[data-scrub-preview]')?.textContent ?? null;

    it('previews under the mouse without moving the replay, telling only what was reached', () => {
      const { store } = renderScrubber();
      fireEvent.pointerMove(slider(), at(35));
      expect(preview()).toBe('Lap 1 of 3, 0:00:25');
      expect(store.getState().clock.get()).toBe(0);

      act(() => store.getState().seek(60));
      fireEvent.pointerMove(slider(), at(35));
      expect(preview()).toContain('D1 leads');
      act(() => store.getState().seek(0));
      fireEvent.pointerMove(slider(), at(35));
      expect(preview()).toContain('D1 leads');

      act(() => store.getState().reset());
      fireEvent.pointerMove(slider(), at(35));
      expect(preview()).toBe('Lap 1 of 3, 0:00:25');
    });

    it('has no preview for a finger that is not dragging, or once the pointer leaves', async () => {
      renderScrubber();
      fireEvent.pointerMove(slider(), { ...at(35), pointerType: 'touch' });
      expect(preview()).toBeNull();
      fireEvent.pointerMove(slider(), at(35));
      fireEvent.pointerLeave(slider());
      await waitFor(() => expect(preview()).toBeNull());
    });

    it('goes where it is pressed, follows the pointer, and slows down away from the bar', () => {
      const { store } = renderScrubber();
      const { clock } = store.getState();
      fireEvent.pointerDown(slider(), at(20));
      expect(clock.get()).toBeCloseTo(20);
      fireEvent.pointerMove(window, at(40));
      expect(clock.get()).toBeCloseTo(40);
      expect(preview()).not.toContain('Fine');

      // 60 px above: half as far
      fireEvent.pointerMove(window, at(60, -44));
      expect(clock.get()).toBeCloseTo(50);
      expect(preview()).toContain('Fine');

      fireEvent.pointerUp(window, at(60, -44));
      expect(clock.get()).toBeCloseTo(50);
      expect(store.getState().scrubbing).toBe(false);
      fireEvent.pointerMove(window, at(90));
      expect(clock.get()).toBeCloseTo(50);
    });

    it("ignores the slider's own last change on release, then listens to it again", async () => {
      const { store } = renderScrubber();
      const { clock } = store.getState();
      fireEvent.pointerDown(slider(), at(20));
      fireEvent.pointerMove(window, at(60, -44));
      expect(clock.get()).toBeCloseTo(40);
      fireEvent.pointerUp(window, at(60, -44));
      fireEvent.change(slider(), { target: { value: '60' } });
      expect(clock.get()).toBeCloseTo(40);

      await new Promise(resolve => setTimeout(resolve));
      fireEvent.change(slider(), { target: { value: '70' } });
      expect(clock.get()).toBe(70);
    });

    it('keeps hold of a finger held still, which sends a context menu event', () => {
      const { store } = renderScrubber();
      const touch = { pointerType: 'touch' };
      fireEvent.pointerDown(slider(), { ...at(20), ...touch });
      fireEvent.contextMenu(slider());
      expect(store.getState().scrubbing).toBe(true);
      expect(preview()).not.toBeNull();
      fireEvent.pointerMove(window, { ...at(30), ...touch });
      expect(store.getState().clock.get()).toBeCloseTo(30);
      fireEvent.pointerUp(window, { ...at(30), ...touch });
      expect(store.getState().scrubbing).toBe(false);
    });

    it('moves nothing when taken hold of at the playhead', () => {
      const { store } = renderScrubber();
      act(() => store.getState().seek(50));
      fireEvent.pointerDown(slider(), at(50.4));
      expect(store.getState().clock.get()).toBe(50);
      // Straight up: slower, but still the furthest moment reached, so it still says who leads
      fireEvent.pointerMove(window, at(50.4, -44));
      expect(store.getState().clock.get()).toBe(50);
      expect(preview()).toContain('Fine');
      expect(preview()).toContain('D1 leads');
      fireEvent.pointerMove(window, at(50.4));
      fireEvent.pointerMove(window, at(51.4));
      expect(store.getState().clock.get()).toBeCloseTo(51);
    });
  });

  it('has no bands in a race without a Safety Car', () => {
    const { container } = renderScrubber({ trackStatus: [] });

    expect(container.querySelectorAll('.bg-flag-yellow, .bg-flag-red')).toHaveLength(0);
  });

  it('keeps its bars out of the accessibility tree, leaving just the slider', () => {
    const { container } = renderScrubber();

    expect(container.querySelector('[aria-hidden="true"] line')).not.toBeNull();
    expect(screen.getAllByRole('slider')).toHaveLength(1);
  });
});
