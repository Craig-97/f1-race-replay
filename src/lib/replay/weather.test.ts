// @vitest-environment node
import { decodeTimeline } from './decode';
import { compassPoint, weatherAt, weatherSentence, windArrowAngle } from './weather';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const timeline = decodeTimeline(sampleTimeline);

describe('weatherAt', () => {
  it('gives the latest reading at or before the moment', () => {
    expect(weatherAt(timeline, 0)).toMatchObject({ time: 0, raining: false });
    expect(weatherAt(timeline, 59.9)).toMatchObject({ time: 0 });
    expect(weatherAt(timeline, 60)).toMatchObject({ time: 60, raining: true });
    expect(weatherAt(timeline, 1000)).toMatchObject({ time: 60 });
  });

  it('is null before the first reading and for a race without weather', () => {
    expect(weatherAt({ ...timeline, weather: timeline.weather.slice(1) }, 30)).toBeNull();
    expect(weatherAt({ ...timeline, weather: [] }, 30)).toBeNull();
  });
});

describe('windArrowAngle', () => {
  it('points downwind on a map drawn with north at the top', () => {
    // A northerly wind blows south: down the page
    expect(windArrowAngle({ north: -90, windDirection: 0 })).toBe(90);
    // A south-westerly blows north-east: up and right
    expect(windArrowAngle({ north: -90, windDirection: 225 })).toBe(315);
  });

  it('turns with the map', () => {
    const upright = windArrowAngle({ north: -90, windDirection: 30 });
    const turned = windArrowAngle({ north: 0, windDirection: 30 });

    expect((turned - upright + 360) % 360).toBe(90);
  });

  it('stays between 0 and 360', () => {
    expect(windArrowAngle({ north: -151, windDirection: 10 })).toBe(39);
    expect(windArrowAngle({ north: 170, windDirection: 359 })).toBe(349);
    expect(windArrowAngle({ north: -180, windDirection: 0 })).toBe(0);
  });
});

describe('compassPoint', () => {
  it('names the nearest of the 8 points', () => {
    expect([0, 45, 90, 135, 180, 225, 270, 315].map(compassPoint)).toEqual([
      'north',
      'north-east',
      'east',
      'south-east',
      'south',
      'south-west',
      'west',
      'north-west'
    ]);
    expect(compassPoint(22)).toBe('north');
    expect(compassPoint(23)).toBe('north-east');
    expect(compassPoint(350)).toBe('north');
    expect(compassPoint(360)).toBe('north');
  });
});

describe('weatherSentence', () => {
  it('reads the chip as one sentence, saying "raining" only while wet', () => {
    expect(weatherSentence(timeline.weather[0])).toBe(
      'Weather: air 22°C, track 27°C, humidity 86%, wind 1.4 metres per second from the south-west.'
    );
    expect(weatherSentence(timeline.weather[1])).toBe(
      'Weather: raining, air 22°C, track 27°C, humidity 88%, wind 1.2 metres per second from the south.'
    );
  });
});
