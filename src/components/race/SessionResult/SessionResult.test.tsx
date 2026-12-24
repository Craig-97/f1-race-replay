import { cleanup, render, renderHook, screen } from '@testing-library/react';
import { getQualifying, getRaceResult, getWeekendResults } from '~/lib/data';
import { QualifyingRow, Race, SessionKind } from '~/lib/season';
import { Qualifying } from '../Qualifying';
import { SessionResult } from './SessionResult';
import { makeRace, sampleClassification } from '~/test/races';

vi.mock('~/lib/data', () => ({
  getQualifying: vi.fn(),
  getRaceResult: vi.fn(),
  getWeekendResults: vi.fn(),
  resultOptions: (race: object) => race
}));

const { code, name, surname, team, teamColour } = sampleClassification[0];
const driver = { driverNumber: 1, code, name, surname, team, teamColour };
const quali = (fields: Partial<QualifyingRow> = {}): QualifyingRow => ({
  ...driver,
  position: 1,
  times: [93, 92, 91],
  fastest: [true, true, true],
  gap: null,
  exit: null,
  ...fields
});

const session = (kind: SessionKind, status: Race['status']) => ({
  kind,
  sessionKey: 7,
  startsAt: '2025-12-06T13:00:00Z',
  endsAt: '2025-12-06T14:00:00Z',
  status
});

const show = async (kind: SessionKind, sessions: Race['sessions'] = []) => {
  const race = makeRace({
    sessions,
    sprint: {
      sessionKey: 2,
      qualifyingKey: null,
      startsAt: '2025-12-06T13:00:00Z',
      endsAt: '2025-12-06T14:00:00Z',
      localDate: '2025-12-06',
      status: 'finished'
    }
  });
  // The React Compiler gives the component hooks, so it's called inside one
  const { result } = renderHook(() => SessionResult({ race, slug: 'abu-dhabi', kind }));
  render(await result.current);
};

describe('SessionResult', () => {
  beforeEach(() => {
    vi.mocked(getQualifying).mockResolvedValue([quali({ times: [90, 89, 88] })]);
    vi.mocked(getRaceResult).mockResolvedValue(sampleClassification);
    vi.mocked(getWeekendResults).mockResolvedValue({
      'practice-1': [{ ...driver, position: 1, time: 95, gap: null, laps: 20 }],
      'practice-3': [{ ...driver, position: 1, time: 94, gap: null, laps: 20 }],
      'sprint-qualifying': [quali()]
    });
  });

  it.each([
    { kind: 'practice-1', heading: 'Practice 1', time: '1:35.000' },
    { kind: 'practice-3', heading: 'Practice 3', time: '1:34.000' },
    { kind: 'sprint-qualifying', heading: 'Sprint qualifying', time: '1:31.000' },
    { kind: 'qualifying', heading: 'Qualifying', time: '1:28.000' },
    { kind: 'sprint', heading: 'Sprint', time: 'Max Verstappen' }
  ] as const)('shows the result of $kind', async ({ kind, heading, time }) => {
    await show(kind);
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    expect(screen.getByRole('table')).toHaveTextContent(time);
  });
});

it.each([
  ['qualifying', 'Watch qualifying replay'],
  ['sprint-qualifying', 'Watch sprint qualifying replay']
] as const)('links the replay of a finished %s only', async (kind, name) => {
  await show(kind, [session(kind, 'finished')]);
  expect(screen.getByRole('link', { name })).toHaveAttribute(
    'href',
    `/races/2025/abu-dhabi/${kind}/replay`
  );
  cleanup();
  await show(kind, [session(kind, 'pending')]);
  expect(screen.queryByRole('link', { name })).not.toBeInTheDocument();
});

// 2023 Belgium: Hulkenberg set no time in sprint qualifying
it('says when a driver set no time in sprint qualifying', () => {
  render(
    <Qualifying
      sprint
      year={2023}
      rows={[
        quali(),
        quali({
          driverNumber: 27,
          position: null,
          times: [null, null, null],
          fastest: [false, false, false],
          exit: 'unplaced'
        })
      ]}
    />
  );
  expect(screen.getAllByRole('row').at(-1)).toHaveTextContent('No time');
});
