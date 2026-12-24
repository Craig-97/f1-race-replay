import { ComponentProps } from 'react';
import { useSelectedLayoutSegment } from 'next/navigation';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { RaceTabs } from '../RaceTabs';
import { RaceTabsSkeleton } from '../RaceTabsSkeleton';

const router = vi.hoisted(() => ({ prefetch: vi.fn() }));

vi.mock('next/navigation', () => ({ useSelectedLayoutSegment: vi.fn(), useRouter: () => router }));
// The prefetch prop leaves nothing on a link, so it's written out
vi.mock('next/link', () => ({
  default: ({ prefetch, ...props }: ComponentProps<'a'> & { prefetch?: boolean }) => (
    <a data-prefetch={String(prefetch ?? 'default')} {...props} />
  )
}));

const BUILT = { year: 2025, slug: 'abu-dhabi' };
const BUILT_SHELLS = [
  'qualifying',
  'lap-chart',
  'tyres',
  'fastest-laps',
  'compare',
  'championship'
].map(tab => `/races/2025/abu-dhabi/${tab}`);

const prefetches = () =>
  within(nav())
    .getAllByRole('link')
    .map(link => link.getAttribute('data-prefetch'));
const asked = () => router.prefetch.mock.calls.map(([href]) => href);

const nav = () => screen.getByRole('navigation', { name: 'Race results' });
const current = () =>
  within(nav())
    .getAllByRole('link')
    .filter(link => link.getAttribute('aria-current') === 'page')
    .map(link => link.textContent);

describe('RaceTabNav', () => {
  beforeEach(() => {
    router.prefetch.mockClear();
  });

  it('links the results tabs of the race', () => {
    vi.mocked(useSelectedLayoutSegment).mockReturnValue(null);
    render(<RaceTabs year={2025} slug="abu-dhabi" hasSprint={false} builtRace={null} />);
    expect(
      within(nav())
        .getAllByRole('link')
        .map(link => [link.textContent, link.getAttribute('href')])
    ).toEqual([
      ['Classification', '/races/2025/abu-dhabi'],
      ['Qualifying', '/races/2025/abu-dhabi/qualifying'],
      ['Lap chart', '/races/2025/abu-dhabi/lap-chart'],
      ['Tyres', '/races/2025/abu-dhabi/tyres'],
      ['Fastest laps', '/races/2025/abu-dhabi/fastest-laps'],
      ['Compare', '/races/2025/abu-dhabi/compare'],
      ['Championship', '/races/2025/abu-dhabi/championship']
    ]);
  });

  it.each([
    [null, 'Classification'],
    ['fastest-laps', 'Fastest laps'],
    ['championship', 'Championship']
  ])('marks the tab for the segment %s as the current page', (segment, label) => {
    vi.mocked(useSelectedLayoutSegment).mockReturnValue(segment);
    render(<RaceTabs year={2025} slug="abu-dhabi" hasSprint={false} builtRace={null} />);
    expect(current()).toEqual([label]);
  });

  it('adds a Sprint tab on a sprint weekend, last, which may prefetch', () => {
    vi.mocked(useSelectedLayoutSegment).mockReturnValue(null);
    render(<RaceTabs year={2024} slug="qatar" hasSprint builtRace={BUILT} />);
    const last = within(nav()).getAllByRole('link').at(-1)!;
    expect(last).toHaveAttribute('href', '/races/2024/qatar/sprint');
    expect(prefetches().at(-1)).toBe('default');
  });

  it('follows the segment as Back and Forward change it', () => {
    vi.mocked(useSelectedLayoutSegment).mockReturnValue('championship');
    const { rerender } = render(
      <RaceTabs year={2025} slug="abu-dhabi" hasSprint={false} builtRace={null} />
    );
    vi.mocked(useSelectedLayoutSegment).mockReturnValue(null);
    // A new slug, so the compiler doesn't reuse the last render
    rerender(<RaceTabs year={2025} slug="qatar" hasSprint={false} builtRace={null} />);
    expect(current()).toEqual(['Classification']);
    expect(screen.getByRole('link', { name: 'Classification' })).toHaveClass('text-text');
  });

  it('lets the built race’s tabs prefetch their own pages', () => {
    vi.mocked(useSelectedLayoutSegment).mockReturnValue(null);
    render(<RaceTabs year={2025} slug="abu-dhabi" hasSprint={false} builtRace={BUILT} />);
    expect(prefetches()).toEqual(Array(7).fill('default'));
    expect(asked()).toEqual([]);
  });

  // Prefetching a page that wasn't built renders it, which fetches its data
  it('keeps another race’s data tabs from prefetching, taking their skeletons from the built race', () => {
    vi.mocked(useSelectedLayoutSegment).mockReturnValue(null);
    const tabs = () => <RaceTabs year={2024} slug="qatar" hasSprint={false} builtRace={BUILT} />;
    const { rerender } = render(tabs());
    // Nor does the tab on screen: its own page
    expect(prefetches()).toEqual(Array(7).fill('false'));
    expect(asked()).toEqual(BUILT_SHELLS);

    // Asked again after a tab change, in case they've expired
    vi.mocked(useSelectedLayoutSegment).mockReturnValue('championship');
    rerender(<RaceTabs year={2024} slug="qatar" hasSprint={false} builtRace={{ ...BUILT }} />);
    expect(asked()).toEqual([...BUILT_SHELLS, ...BUILT_SHELLS]);
    // The classification is already loaded, so its tab may prefetch from elsewhere
    expect(prefetches()).toEqual(['default', ...Array(6).fill('false')]);
  });

  it.each(['pointer', 'focus'])('asks for the skeletons again when a %s arrives', arrival => {
    vi.mocked(useSelectedLayoutSegment).mockReturnValue(null);
    render(<RaceTabs year={2024} slug="qatar" hasSprint={false} builtRace={BUILT} />);
    router.prefetch.mockClear();
    const link = screen.getByRole('link', { name: 'Championship' });
    if (arrival === 'pointer') fireEvent.pointerEnter(nav().parentElement!);
    else fireEvent.focus(link);
    expect(asked()).toEqual(BUILT_SHELLS);
  });

  it('still holds the data tabs back when no race was built', () => {
    vi.mocked(useSelectedLayoutSegment).mockReturnValue(null);
    render(<RaceTabs year={2024} slug="qatar" hasSprint={false} builtRace={null} />);
    expect(prefetches()).toEqual(Array(7).fill('false'));
    expect(asked()).toEqual([]);
  });

  it('has a skeleton with the same labels and no links', () => {
    const { container } = render(<RaceTabsSkeleton />);
    expect(container).toHaveTextContent(
      'ClassificationQualifyingLap chartTyresFastest lapsCompareChampionship'
    );
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
