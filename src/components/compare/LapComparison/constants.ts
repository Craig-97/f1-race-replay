import { ChartDomain, ChartTick } from '~/lib/charts';
import { LapTelemetry } from '~/lib/season';

interface TelemetryChart {
  key: keyof Pick<LapTelemetry, 'speed' | 'throttle' | 'brake' | 'gear'>;
  title: string;
  unit: string;
  domain: ChartDomain;
  ticks: ChartTick[];
  className: string;
}

const ticks = (...values: number[]) => values.map(at => ({ at, label: String(at) }));

/* The charts of a lap, top to bottom, on one distance axis */
export const TELEMETRY_CHARTS: TelemetryChart[] = [
  {
    key: 'speed',
    title: 'Speed',
    unit: 'km/h',
    domain: { min: 40, max: 360 },
    ticks: ticks(100, 200, 300),
    className: 'h-56 sm:h-64'
  },
  {
    key: 'throttle',
    title: 'Throttle',
    unit: '%',
    domain: { min: 0, max: 100 },
    ticks: ticks(0, 50, 100),
    className: 'h-28'
  },
  {
    key: 'brake',
    title: 'Brake',
    unit: '%',
    domain: { min: 0, max: 100 },
    ticks: ticks(0, 100),
    className: 'h-24'
  },
  {
    key: 'gear',
    title: 'Gear',
    unit: '',
    domain: { min: 0, max: 8 },
    ticks: ticks(2, 4, 6, 8),
    className: 'h-32'
  }
];

// The readout, then the charts with their titles and gaps: what loading takes the place of
export const TELEMETRY_MIN_HEIGHT = 'min-h-188 sm:min-h-196';
