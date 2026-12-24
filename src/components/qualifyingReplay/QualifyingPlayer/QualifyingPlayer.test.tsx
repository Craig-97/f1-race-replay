import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QUALIFYING_SESSION } from '~/lib/qualifying';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { Scrubber } from '../../replay/Scrubber';
import { PartClock } from '../PartClock';
import { PartCounter } from '../PartCounter';
import { PartMarks } from '../PartMarks';
import { QualifyingTower } from '../QualifyingTower';
import { recordedQualifying } from '~/test/qualifying';

const timeline = decodeTimeline(recordedQualifying('british2026'));
const [q1, q2, q3] = timeline.qualifying!.parts;

const renderPlayer = () => {
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  render(
    <ReplayStoreProvider timeline={timeline} session={QUALIFYING_SESSION}>
      <PartCounter />
      <QualifyingTower />
      <PartClock />
      <Scrubber marks={<PartMarks />} />
      <Capture />
    </ReplayStoreProvider>
  );
  return store!;
};

const items = () =>
  within(screen.getByRole('list', { name: 'Best times' }))
    .getAllByRole('listitem')
    .map(item => item.textContent);

const seek = (store: ReplayStore, tenths: number) =>
  act(() => store.getState().seek(Math.ceil(tenths / 10)));

describe('the qualifying player', () => {
  it('shows the part, its time left, and nobody with a time as Q1 starts', () => {
    const store = renderPlayer();
    seek(store, q1.start);
    expect(screen.getByText('Q1', { selector: 'p span' })).toBeInTheDocument();
    expect(items()).toHaveLength(23);
    expect(items()[16]).toBe('Elimination zone');
    expect(items().filter(text => text?.includes('No time'))).toHaveLength(22);
  });

  it('has the fastest by time and the rest by gap, or everyone by time', async () => {
    const store = renderPlayer();
    seek(store, q1.settled);
    // Bortoleto's 1:29.276, and Lawson 0.024 behind
    expect(items()[0]).toContain('1:29.276');
    expect(items()[1]).toContain('+0.024');

    await userEvent.click(screen.getByRole('radio', { name: 'Time' }));
    expect(items()[1]).toContain('1:29.300');
  });

  it('keeps those knocked out below the line, with the time they went out on', () => {
    const store = renderPlayer();
    seek(store, q2.start);
    expect(items()[10]).toBe('Elimination zone');
    expect(items()[17]).toContain('Surname 31');
    expect(items()[17]).toContain('1:30.680');
    seek(store, q3.start);
    expect(items()).not.toContain('Elimination zone');
    expect(items()).toHaveLength(22);
  });

  it('ends on the result', () => {
    const store = renderPlayer();
    seek(store, timeline.duration * 10);
    expect(items()[0]).toContain('Surname 12');
    expect(items()[0]).toContain('1:28.111');
  });

  it('says the part and time left on the scrubber, and names its parts under it', () => {
    const store = renderPlayer();
    seek(store, q3.start);
    expect(screen.getByRole('slider', { name: 'Timeline' })).toHaveAttribute(
      'aria-valuetext',
      'Q3, 13:00 left'
    );
    expect(screen.getAllByText(/^Q[123]$/).length).toBeGreaterThanOrEqual(3);
  });

  it('steps from part to part', () => {
    const store = renderPlayer();
    seek(store, q1.start);
    act(() => store.getState().seekLap(1));
    expect(store.getState().tower.part).toBe(1);
    act(() => store.getState().seekLap(-1));
    expect(store.getState().tower.part).toBe(0);
  });
});
