import { cloneElement, ReactElement, ReactNode } from 'react';
import { render, renderHook, screen, within } from '@testing-library/react';
import { PracticeRow, QualifyingRow } from '~/lib/season';
import { Practice } from '../Practice';
import { Qualifying } from '../Qualifying';
import { SessionPanel } from './SessionPanel';

vi.mock('~/lib/data', () => ({ sessionFrom: vi.fn() }));

const driver = (code: string) => ({
  driverNumber: code.charCodeAt(0),
  code,
  name: `Driver ${code}`,
  surname: code,
  team: 'Team',
  teamColour: '#ffffff'
});
const practice = (code: string, fields: Partial<PracticeRow>): PracticeRow => ({
  ...driver(code),
  position: 1,
  time: 92.741,
  gap: null,
  laps: 29,
  ...fields
});

const Broken = (): ReactNode => {
  throw new Error('OpenF1 is down');
};

const cells = (index: number) =>
  within(screen.getAllByRole('row')[index])
    .getAllByRole('cell')
    .map(cell => cell.textContent);

it('replaces only the session’s own result when it fails', () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const panel = renderHook(() =>
    SessionPanel({
      params: Promise.resolve({ year: '2026', slug: 'china' }),
      kind: 'practice-1',
      subject: 'the practice times',
      skeleton: null
    })
  ).result.current as ReactElement<{ children: ReactElement }>;
  render(cloneElement(panel, undefined, cloneElement(panel.props.children, undefined, <Broken />)));
  expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t load the practice times.');
  expect(screen.getByRole('heading', { name: 'Practice 1' })).toHaveClass('sr-only');
  vi.restoreAllMocks();
});

describe('Practice', () => {
  it('shows times, gaps and laps, and says when a driver set no time', () => {
    render(
      <Practice
        title="Practice 1"
        year={2026}
        rows={[
          practice('RUS', {}),
          practice('ANT', { position: 2, time: 92.861, gap: 0.12, laps: 30 }),
          practice('BOT', { position: 22, time: null, laps: 3 })
        ]}
      />
    );
    expect(cells(1)).toEqual(['1', '1:32.741 (fastest)', '–', '29']);
    expect(cells(2)).toEqual(['2', '1:32.861', '+0.120', '30']);
    expect(cells(3)).toEqual(['—', 'No time', '3']);
  });

  it('says so when there is no result yet', () => {
    render(<Practice title="Practice 2" year={2026} rows={[]} />);
    expect(screen.getByText('There are no Practice 2 times for this race.')).toBeInTheDocument();
  });
});

it('names sprint qualifying’s parts SQ1 to SQ3', () => {
  const row = (code: string, fields: Partial<QualifyingRow>): QualifyingRow => ({
    ...driver(code),
    position: 1,
    times: [93, 92, 91],
    fastest: [true, true, true],
    gap: null,
    exit: null,
    ...fields
  });
  render(
    <Qualifying
      sprint
      year={2026}
      rows={[row('RUS', {}), row('SAI', { position: 17, times: [95, null, null], exit: 'Q1' })]}
    />
  );
  expect(screen.getByRole('heading', { name: 'Sprint qualifying' })).toBeInTheDocument();
  expect(screen.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual(
    expect.arrayContaining(['SQ1', 'SQ2', 'SQ3'])
  );
  expect(screen.getByText('Out in SQ1')).toBeInTheDocument();
});
