import { ComponentProps } from 'react';
import { useSelectedLayoutSegment } from 'next/navigation';
import { render, screen, within } from '@testing-library/react';
import { Race, WeekendSession } from '~/lib/season';
import { RaceOnly } from '../RaceOnly';
import { Sessions } from '../Sessions';
import { makeRace } from '~/test/races';

const router = vi.hoisted(() => ({ prefetch: vi.fn() }));

vi.mock('next/navigation', () => ({ useSelectedLayoutSegment: vi.fn(), useRouter: () => router }));
// The prefetch prop leaves nothing on a link, so it's written out
vi.mock('next/link', () => ({
  default: ({ prefetch, ...props }: ComponentProps<'a'> & { prefetch?: boolean }) => (
    <a data-prefetch={String(prefetch ?? 'default')} {...props} />
  )
}));

const session = (kind: WeekendSession['kind'], fields: Partial<WeekendSession> = {}) => ({
  kind,
  sessionKey: 1,
  startsAt: '2026-03-13T03:30:00Z',
  endsAt: '2026-03-13T04:30:00Z',
  status: 'finished' as const,
  ...fields
});

const sprintWeekend = (fields: Partial<Race> = {}) =>
  makeRace({
    year: 2026,
    slug: 'china',
    gmtOffset: '08:00:00',
    sessions: [
      session('practice-1'),
      session('sprint-qualifying'),
      session('sprint'),
      session('qualifying'),
      session('race')
    ],
    ...fields
  });

const links = () =>
  screen.getAllByRole('link').map(link => [link.textContent, link.getAttribute('href')]);
const current = () =>
  screen
    .getAllByRole('link')
    .filter(link => link.hasAttribute('aria-current'))
    .map(link => link.textContent);

describe('Sessions', () => {
  beforeEach(() => {
    router.prefetch.mockClear();
    vi.mocked(useSelectedLayoutSegment).mockReturnValue(null);
  });

  it('links the weekend’s sessions in the order they were run', () => {
    render(<Sessions race={sprintWeekend()} slug="china" builtRace={null} />);
    expect(links()).toEqual([
      ['Practice 1', '/races/2026/china/practice-1'],
      ['Sprint qualifying', '/races/2026/china/sprint-qualifying'],
      ['Sprint', '/races/2026/china/sprint'],
      ['Qualifying', '/races/2026/china/qualifying'],
      ['Race', '/races/2026/china']
    ]);
  });

  it.each([
    [null, 'Race'],
    ['tyres', 'Race'],
    ['qualifying', 'Qualifying'],
    ['practice-1', 'Practice 1']
  ])('marks the session for the segment %s', (segment, label) => {
    vi.mocked(useSelectedLayoutSegment).mockReturnValue(segment);
    render(<Sessions race={sprintWeekend()} slug="china" builtRace={null} />);
    expect(current()).toEqual([label]);
  });

  it('says the race’s link is the current session, not the current page, on a race tab', () => {
    vi.mocked(useSelectedLayoutSegment).mockReturnValue('tyres');
    render(<Sessions race={sprintWeekend()} slug="china" builtRace={null} />);
    expect(screen.getByRole('link', { name: 'Race' })).toHaveAttribute('aria-current', 'true');
  });

  // Otherwise a click on one shows nothing until its page answers
  it('prefetches the sessions the built race has no skeleton for, except the one on screen', () => {
    const built = makeRace({
      sessionKey: 5,
      slug: 'qatar',
      year: 2026,
      sessions: [
        session('practice-1'),
        session('practice-2'),
        session('qualifying'),
        session('race')
      ]
    });
    vi.mocked(useSelectedLayoutSegment).mockReturnValue('sprint');
    render(<Sessions race={sprintWeekend()} slug="china" builtRace={built} />);
    expect(
      screen.getAllByRole('link').map(link => [link.textContent, link.dataset.prefetch])
    ).toEqual([
      ['Practice 1', 'false'],
      ['Sprint qualifying', 'default'],
      ['Sprint', 'false'],
      ['Qualifying', 'false'],
      ['Race', 'false']
    ]);
    // Not Practice 2: this weekend has none
    expect(router.prefetch.mock.calls.map(([href]) => href)).toEqual([
      '/races/2026/qatar/practice-1',
      '/races/2026/qatar/qualifying'
    ]);
  });

  it('shows when the sessions still to come are run, and selects the last one that was', () => {
    const race = sprintWeekend({
      status: 'upcoming',
      winner: undefined,
      sessions: [
        session('practice-1'),
        session('sprint-qualifying'),
        session('race', { status: 'upcoming', startsAt: '2026-03-15T07:00:00Z' })
      ]
    });
    render(<Sessions race={race} slug="china" builtRace={null} />);
    expect(links()).toHaveLength(2);
    expect(current()).toEqual(['Sprint qualifying']);
    const last = within(screen.getByRole('navigation', { name: 'Weekend sessions' }))
      .getAllByRole('listitem')
      .at(-1);
    expect(last).toHaveTextContent('RaceSun 15:00 track time');
  });

  it('says a sprint has no result once the race is over, not when it starts', () => {
    const race = sprintWeekend({
      sessions: [session('sprint', { status: 'pending' }), session('race')]
    });
    render(<Sessions race={race} slug="china" builtRace={null} />);
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('SprintNo result');
  });

  it('is left out before the weekend’s first session has been run', () => {
    const race = sprintWeekend({
      status: 'upcoming',
      sessions: [session('practice-1', { status: 'upcoming' })]
    });
    const { container } = render(<Sessions race={race} slug="china" builtRace={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  // Prefetching a page that wasn't built renders it, which asks OpenF1 for its data
  it('prefetches only the built race’s pages, which lend others their skeletons', () => {
    const built = sprintWeekend({ sessionKey: 5, slug: 'qatar' });
    const { unmount } = render(<Sessions race={sprintWeekend()} slug="china" builtRace={built} />);
    const prefetches = () =>
      new Set(screen.getAllByRole('link').map(link => link.getAttribute('data-prefetch')));
    expect(prefetches()).toEqual(new Set(['false']));
    expect(router.prefetch.mock.calls.map(([href]) => href)).toEqual([
      '/races/2026/qatar/practice-1',
      '/races/2026/qatar/sprint-qualifying',
      '/races/2026/qatar/sprint',
      '/races/2026/qatar/qualifying'
    ]);
    unmount();
    render(<Sessions race={built} slug="qatar" builtRace={built} />);
    expect(prefetches()).toEqual(new Set(['default']));
  });
});

describe('RaceOnly', () => {
  it.each([
    [null, true],
    ['championship', true],
    ['practice-2', false],
    ['sprint', false]
  ])('on the segment %s, shows the race’s tabs: %s', (segment, shown) => {
    vi.mocked(useSelectedLayoutSegment).mockReturnValue(segment);
    render(<RaceOnly>Tabs</RaceOnly>);
    expect(screen.queryByText('Tabs') !== null).toBe(shown);
  });
});
