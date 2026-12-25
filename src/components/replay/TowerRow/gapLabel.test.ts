// @vitest-environment node
import { TowerRow } from '~/lib/replay';
import { gapLabel } from './gapLabel';

const row = (overrides: Partial<TowerRow>): TowerRow => ({
  driver: 4,
  position: 2,
  gap: { seconds: 3.4 },
  interval: { seconds: 1.2 },
  compound: 'medium',
  status: 'running',
  ...overrides
});

describe('gapLabel', () => {
  it('shows the interval or the gap by mode', () => {
    expect(gapLabel(row({}), { mode: 'interval', lap: 5 })).toEqual({ text: '+1.2', tag: false });
    expect(gapLabel(row({}), { mode: 'leader', lap: 5 })).toEqual({ text: '+3.4', tag: false });
  });

  it('shows "Leader" for the leader in interval mode and the lap in leader mode', () => {
    const leader = row({ position: 1, gap: { seconds: 0 }, interval: null });

    expect(gapLabel(leader, { mode: 'interval', lap: 23 }).text).toBe('Leader');
    expect(gapLabel(leader, { mode: 'leader', lap: 23 }).text).toBe('Lap 23');
  });

  it('shows laps down in both modes', () => {
    const lapped = row({ gap: { laps: 1 }, interval: { laps: 1 } });

    expect(gapLabel(lapped, { mode: 'interval', lap: 5 }).text).toBe('+1 Lap');
    expect(gapLabel(lapped, { mode: 'leader', lap: 5 }).text).toBe('+1 Lap');
  });

  it('tags PIT, OUT and DSQ instead of a time', () => {
    expect(gapLabel(row({ status: 'pit' }), { mode: 'interval', lap: 5 })).toEqual({
      text: 'PIT',
      tag: true
    });
    expect(gapLabel(row({ status: 'out' }), { mode: 'leader', lap: 5 }).text).toBe('OUT');
    expect(gapLabel(row({ status: 'dsq', position: 1 }), { mode: 'leader', lap: 5 }).text).toBe(
      'DSQ'
    );
  });

  it('shows the tyre’s age or the places against the grid for every car, the leader too', () => {
    const leader = row({ position: 1, tyreAge: 0, places: 2 });
    expect(gapLabel(leader, { mode: 'tyres', lap: 5 })).toEqual({ text: 'New', tag: false });
    expect(gapLabel(row({ tyreAge: 1 }), { mode: 'tyres', lap: 5 }).text).toBe('1 lap');
    expect(gapLabel(leader, { mode: 'places', lap: 5 }).places).toBe(2);
    expect(gapLabel(row({}), { mode: 'tyres', lap: 5 }).spoken).toBe('Tyre age unknown');
    expect(gapLabel(row({}), { mode: 'places', lap: 5 }).spoken).toBe('No grid place');
    expect(gapLabel(row({ status: 'pit' }), { mode: 'tyres', lap: 5 }).tag).toBe(true);
  });

  it('shows a dash, said in words, while the interval is unknown', () => {
    expect(gapLabel(row({ interval: null }), { mode: 'interval', lap: 1 })).toEqual({
      text: '–',
      tag: false,
      spoken: 'No interval'
    });
    expect(gapLabel(row({ gap: null }), { mode: 'leader', lap: 1 }).spoken).toBe('No gap');
  });
});
