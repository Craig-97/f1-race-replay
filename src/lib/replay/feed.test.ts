import { decodeTimeline } from './decode';
import { feedCountAt, raceFeed } from './feed';
import { keyMoments, momentFrom, momentStart } from './moments';
import { isMajorMessage, raceControlText, raceControlTone } from './raceControlText';
import { ReplayTimeline } from './types';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const decode = (changes: Partial<ReplayTimeline> = {}) =>
  decodeTimeline({ ...sampleTimeline, ...changes });

describe('raceControlText', () => {
  it.each([
    [
      'CAR 10 (GAS) TIME 1:27.040 DELETED - TRACK LIMITS AT TURN 10 LAP 5 15:10:17',
      'GAS time 1:27.040 deleted: track limits at turn 10, lap 5'
    ],
    [
      'CAR 3 (VER) LAP DELETED - TRACK LIMITS AT TURN 6 LAP 13 11:24:28 (PIT)',
      'VER lap deleted: track limits at turn 6, lap 13'
    ],
    [
      'FIA STEWARDS: TURN 10 INCIDENT INVOLVING CARS 81 (PIA) AND 23 (ALB) UNDER INVESTIGATION - CAUSING A COLLISION (16:25:37)',
      'Turn 10 incident involving PIA and ALB under investigation: causing a collision'
    ],
    [
      'FIA STEWARDS: PENALTY SERVED - 10 SECOND TIME PENALTY FOR CAR 23 (ALB) - SPEEDING IN THE PIT LANE',
      'Penalty served: 10 second time penalty for ALB, speeding in the pit lane'
    ],
    ['SAFETY CAR IN THIS LAP', 'Safety Car in this lap'],
    ['VSC DEPLOYED', 'VSC deployed'],
    ['CAR 1 (VSC) STOPPED', 'VSC stopped'],
    ['RACE WILL RESUME AT 15:33', 'Race will resume at 15:33']
  ])('%s', (message, text) => {
    expect(raceControlText(message)).toBe(text);
  });

  it.each([
    ['RED FLAG - RACE SUSPENDED', 'red', true],
    ['SAFETY CAR DEPLOYED', 'yellow', true],
    ['DOUBLE YELLOW IN TRACK SECTOR 13', 'yellow', false],
    ['VSC ENDING', 'green', true],
    // How race control wrote it until 2025
    ['VIRTUAL SAFETY CAR DEPLOYED', 'yellow', true],
    ['VIRTUAL SAFETY CAR ENDING', 'green', true],
    ['FIA STEWARDS: 5 SECOND TIME PENALTY FOR CAR 18 (STR) - TRACK LIMITS', 'penalty', true],
    [
      'FIA STEWARDS: PENALTY SERVED - 5 SECOND TIME PENALTY FOR CAR 18 (STR) - TRACK LIMITS',
      'penalty',
      false
    ],
    ['MARSHALS ON TRACK AT TURN 9', 'neutral', false]
  ])('reads %s as %s', (...[message, tone, major]) => {
    expect(raceControlTone(message)).toBe(tone);
    expect(isMajorMessage(message)).toBe(major);
  });
});

describe('raceFeed', () => {
  it('has messages, radio, passes, stops and retirements in time order', () => {
    const feed = raceFeed(decode());
    expect(feed.map(event => event.time)).toEqual(
      feed.map(event => event.time).toSorted((a, b) => a - b)
    );
    const texts = feed.map(event => event.text);
    // Car 2's series ends at 50 s; car 3 is second when it enters the lane at 45 s
    expect(texts).toContain('D2 is out of the race');
    expect(texts).toContain('D3 pits from P2');
    expect(texts).toContain('D3 leaves the pits, 2.3s stop');
    expect(feed.filter(event => event.kind === 'radio').map(event => event.driver)).toEqual([1, 3]);
    expect(new Set(feed.map(event => event.id)).size).toBe(feed.length);
  });

  it('counts only what has happened by a moment', () => {
    const feed = raceFeed(decode());
    const count = feedCountAt(feed, 50);
    expect(feed.slice(0, count).every(event => event.time <= 50)).toBe(true);
    expect(feed.slice(count).every(event => event.time > 50)).toBe(true);
    expect(feedCountAt(feed, 0)).toBe(0);
    expect(feedCountAt(feed, 100)).toBe(feed.length);
  });

  it('gives cards to passes for the points, and not to those further back', () => {
    const feed = raceFeed(
      decode({
        overtakes: [
          [500, 3, 2, 10],
          [600, 3, 4, 11]
        ]
      })
    );
    expect(feed.filter(({ text }) => text.includes('passes')).map(({ card }) => card)).toEqual([
      true,
      false
    ]);
  });

  it('leaves out waits in the pit lane under a red flag, and the length of a long stop', () => {
    const red = raceFeed(decode({ trackStatus: [[440, 600, 'red']] }));
    expect(red.some(({ text }) => text.includes('pits'))).toBe(false);
    const repair = raceFeed(decode({ pits: [[3, 550, 100, 900]] }));
    expect(repair.map(({ text }) => text)).toContain('D3 leaves the pits');
  });

  it('is empty for a race with nothing recorded', () => {
    const quiet = decode({
      raceControl: [],
      radio: [],
      overtakes: [],
      pits: [],
      trackStatus: [],
      classification: []
    });
    expect(raceFeed(quiet)).toEqual([]);
    expect(keyMoments(quiet)).toEqual([]);
  });
});

describe('keyMoments', () => {
  const moments = keyMoments(
    decode({
      overtakes: [
        [320, 3, 2, 2],
        [900, 1, 3, 1],
        [950, 4, 3, 4]
      ]
    })
  );

  it('has the Safety Car, top-three passes and stops, and retirements, close ones as one', () => {
    expect(moments).toEqual([
      { time: 20, text: 'Safety Car' },
      { time: 32, text: 'D3 passes D2 for P2' },
      { time: 45, text: 'D3 pits from P2, D2 is out of the race' },
      { time: 90, text: 'D1 passes D3 for P1' }
    ]);
  });

  it('goes to the next and the previous from anywhere', () => {
    const at = (time: number, direction: 1 | -1) => momentFrom(moments, { time, direction })?.time;
    expect(at(0, 1)).toBe(20);
    // Already at its start: on to the one after
    expect(at(15, 1)).toBe(32);
    expect(at(86, 1)).toBeUndefined();
    // Just after a jump, back means the one before; later on, the same one again
    expect(at(28, -1)).toBe(20);
    expect(at(30, -1)).toBe(32);
    expect(at(10, -1)).toBeUndefined();
    expect(at(100, -1)).toBe(90);
  });

  it('starts 5 s before a moment, never before the replay', () => {
    expect(momentStart({ time: 20, text: '' })).toBe(15);
    expect(momentStart({ time: 3, text: '' })).toBe(0);
  });
});
