import { act, render, screen, waitFor } from '@testing-library/react';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { TrackMap } from './TrackMap';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const timeline = decodeTimeline(sampleTimeline);

const renderMap = () => {
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  const view = render(
    <ReplayStoreProvider timeline={timeline}>
      <TrackMap raceName="Test Grand Prix" />
      <Capture />
    </ReplayStoreProvider>
  );
  return { ...view, store: store! };
};

const marker = (container: HTMLElement, code: string) =>
  container.querySelector<SVGGElement>(`[data-driver="${code}"]`)!;

/* [x, y] from a marker's `translate(…)` (jsdom drops a 0 y) */
const position = (container: HTMLElement, code: string) => {
  const [x = 0, y = 0] = [...marker(container, code).style.transform.matchAll(/-?[\d.]+/g)].map(
    Number
  );
  return [x, y];
};

describe('TrackMap', () => {
  it('is an image named after the race, with one marker per car', () => {
    const { container } = renderMap();

    expect(screen.getByRole('img', { name: /Track map of the Test Grand Prix/ })).toBeVisible();
    expect(container.querySelectorAll('[data-driver]')).toHaveLength(4);
  });

  it('can be sized by where it is used', () => {
    render(
      <ReplayStoreProvider timeline={timeline}>
        <TrackMap raceName="Test Grand Prix" className="max-h-40" />
      </ReplayStoreProvider>
    );

    const map = screen.getByRole('img');
    expect(map).toHaveClass('max-h-40', 'w-full');
    expect(map).not.toHaveClass('max-h-[60vh]');
  });

  it('places each car on the outline at the replay time, and moves it with the clock', async () => {
    const { container, store } = renderMap();

    // Every car starts at 0 m: the first outline point
    expect(position(container, 'D1')).toEqual([0, 0]);
    act(() => store.getState().clock.set(0.15));

    // Car 1 runs 50 m/s: 7.5 m, halfway between the second and third outline points
    await waitFor(() => expect(position(container, 'D1')).toEqual([7.5, 0]));
  });

  it('marks the leader with a halo and the team’s second car with a ring', () => {
    const { container } = renderMap();

    expect(marker(container, 'D1').querySelectorAll('circle')).toHaveLength(2);
    expect(marker(container, 'D2').querySelectorAll('circle')).toHaveLength(1);
    expect(marker(container, 'D2').querySelector('circle')).toHaveAttribute('stroke', '#FF0000');
  });

  it('draws the highlighted car on top, labelled with its code, the others faded back', async () => {
    const { container, store } = renderMap();

    act(() => store.getState().highlight(3));

    const markers = [...container.querySelectorAll<SVGGElement>('[data-driver]')];
    expect(markers.at(-1)).toHaveAttribute('data-driver', 'D3');
    expect(marker(container, 'D3').querySelector('text')).toHaveTextContent('D3');
    await waitFor(() => expect(Number(marker(container, 'D1').style.opacity)).toBeLessThan(0.5));
    expect(Number(marker(container, 'D3').style.opacity || 1)).toBe(1);
  });
});
