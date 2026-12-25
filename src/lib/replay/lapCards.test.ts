import { decodeTimeline } from './decode';
import { raceFeed } from './feed';
import { ReplayTimeline } from './types';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

/* A race of `laps` 10 s laps: car 1 starts lap n at 10n s */
const cards = (laps: number, trackStatus: ReplayTimeline['trackStatus'] = []) =>
  raceFeed(
    decodeTimeline({
      ...sampleTimeline,
      totalLaps: laps,
      chequered: (laps + 1) * 100,
      laps: { 1: Array.from({ length: laps }, (_, index) => (index + 1) * 100) },
      trackStatus
    })
  )
    .filter(event => event.landmark)
    .map(({ time, text, card }) => [time, text, card]);

describe('lap cards', () => {
  it('come once each, as the leader starts the lap', () => {
    expect(cards(20)).toEqual([
      [160, '5 laps to go', true],
      [200, 'Final lap', true]
    ]);
  });

  it('are not in a race under 10 laps', () => {
    expect(cards(9)).toEqual([]);
    expect(cards(10)).toHaveLength(2);
  });

  it('leave out "5 laps to go" under a red flag', () => {
    expect(cards(20, [[1500, 1700, 'red']])).toEqual([[200, 'Final lap', true]]);
    expect(cards(20, [[1500, 1700, 'sc']])).toHaveLength(2);
  });

  it('are not in a race stopped for good', () => {
    expect(cards(20, [[2050, 2100, 'red']])).toEqual([]);
  });
});
