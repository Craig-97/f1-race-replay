import { DecodedTimeline, WeatherReading } from './decode';
import { formatTemperature, formatWind } from './format';
import { lastTimedAtOrBefore } from './interpolate';

/* The latest reading at or before `time` (seconds from t0), or null when there is none */
export const weatherAt = (timeline: DecodedTimeline, time: number) =>
  timeline.weather[lastTimedAtOrBefore(timeline.weather, time)] ?? null;

/*
 * Where the wind arrow points on the drawn map, in degrees on SVG axes (0 = right, 90 = down),
 * from 0 up to 360: downwind, so 180° from where the wind comes from, turned as the map is
 */
export const windArrowAngle = ({
  north,
  windDirection
}: {
  /* The map's north (`TrackShape.north`) */
  north: number;
  /* Degrees the wind comes from, clockwise from north */
  windDirection: number;
}) => (((north + windDirection + 180) % 360) + 360) % 360;

const COMPASS_POINTS = [
  'north',
  'north-east',
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west'
] as const;

/* The nearest of the 8 compass points to a bearing in degrees: 225 → "south-west" */
export const compassPoint = (degrees: number) =>
  COMPASS_POINTS[((Math.round(degrees / 45) % 8) + 8) % 8];

/*
 * The weather chip for screen readers, as one sentence: "Weather: raining, air 22°C, track 27°C,
 * humidity 86%, wind 1.4 metres per second from the south-west."
 */
export const weatherSentence = (reading: WeatherReading) =>
  `Weather: ${reading.raining ? 'raining, ' : ''}air ${formatTemperature(reading.air)}C, ` +
  `track ${formatTemperature(reading.track)}C, humidity ${Math.round(reading.humidity)}%, ` +
  `wind ${formatWind(reading.windSpeed)} metres per second from the ` +
  `${compassPoint(reading.windDirection)}.`;
