import { act, render, screen, within } from '@testing-library/react';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { DriverPanel } from '../DriverPanel';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

/*
 * The sample race: car 1 laps at 10, 40, 70 s (lap 1's S1 ends at 20 s, S2 at 32 s), flag at
 * 80 s; car 2 retires 8 s into lap 2; car 3 is in the pit lane from 45 to 55 s on used hards;
 * car 4 has no S1 on lap 1 and is disqualified.
 */
const timeline = decodeTimeline(sampleTimeline);

/* The panel open for `driver` at `time` */
const renderPanel = ({ driver, time }: { driver: number; time: number }) => {
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  render(
    <ReplayStoreProvider timeline={timeline}>
      <Capture />
      <DriverPanel />
    </ReplayStoreProvider>
  );
  act(() => {
    store!.getState().seek(time);
    store!.getState().togglePin(driver);
  });
  return store!;
};

/* The lap table's body rows as text, newest first */
const lapRows = () =>
  within(screen.getByRole('table', { name: 'Laps' }))
    .getAllByRole('row')
    .slice(1)
    .map(row => row.textContent);

const stints = () =>
  within(screen.getAllByRole('list', { name: 'Stints' })[0])
    .getAllByRole('listitem')
    .map(item => item.textContent);

describe('DriverLapsView', () => {
  it('shows no laps on the grid, only the starting tyre', () => {
    renderPanel({ driver: 1, time: 5 });

    expect(screen.getByText('No laps yet.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(stints()).toEqual(['MMedium tyresLap 1 onNew']);
    expect(screen.getByRole('region', { name: 'Driver 1' })).toHaveTextContent('Medium tyresNew');
    // The tyre strip is still empty: no lap has been raced
    const letterBoxes = [...document.querySelectorAll<HTMLElement>('.bg-line > [style*="width"]')];
    expect(letterBoxes.map(box => box.style.width)).toEqual(['0%']);
  });

  it('fills in the live lap sector by sector, coloured as it shows', () => {
    const store = renderPanel({ driver: 1, time: 15 });
    expect(lapRows()).toEqual(['1 in progress····']);

    act(() => store.getState().seek(20));
    expect(lapRows()).toEqual(['1 in progress10.000 Fastest sector···']);

    act(() => store.getState().seek(32));
    expect(lapRows()).toEqual(['1 in progress10.000 Fastest sector12.000 Fastest sector··']);
  });

  it('completes the lap at the line, with a new live row above it', () => {
    renderPanel({ driver: 1, time: 45 });

    expect(lapRows()).toEqual([
      '2 in progress····',
      '110.000 Fastest sector12.000 Fastest sector8.000 Fastest sector30.000 Fastest lap'
    ]);
  });

  it('marks a personal best green once someone else is quicker', () => {
    // Car 1's lap 2 S1 (9 s) beats car 3's lap 1 S1 (11 s); car 3's lap 2 S1 is 11.5 s
    renderPanel({ driver: 3, time: 79 });

    const rows = lapRows();
    expect(rows.at(-1)).toMatch(/^111\.000 Personal best/);
  });

  it('tags the pit lap and shows the change of tyres', () => {
    renderPanel({ driver: 3, time: 50 });

    expect(lapRows()[0]).toMatch(/^2 in progressPIT/);
    expect(stints()).toEqual(['SSoft tyresLap 1New', 'HHard tyresLap 2 onUsed, 3 laps']);
    expect(screen.getByRole('region', { name: 'Driver 3' })).toHaveTextContent('Hard tyres3 laps');
  });

  it('keeps a retired car’s completed laps, with no live row and the OUT tag', () => {
    renderPanel({ driver: 2, time: 60 });

    expect(lapRows()).toHaveLength(1);
    expect(lapRows()[0]).toMatch(/^1/);
    expect(lapRows()[0]).not.toContain('in progress');
    expect(screen.getByRole('region', { name: 'Driver 2' })).toHaveTextContent('OUT');
  });

  it('shows "–" for a sector OpenF1 has no time for', () => {
    renderPanel({ driver: 4, time: 60 });

    expect(lapRows().at(-1)).toMatch(/^1–/);
  });

  it('lets the keyboard reach the laps to scroll them', () => {
    renderPanel({ driver: 1, time: 45 });

    expect(screen.getByRole('region', { name: 'Laps' })).toHaveAttribute('tabindex', '0');
  });
});
