import { useSelectedLayoutSegment } from 'next/navigation';
import { render, screen, within } from '@testing-library/react';
import { RaceTabs } from '../RaceTabs';
import { RaceTabsSkeleton } from '../RaceTabsSkeleton';

vi.mock('next/navigation', () => ({ useSelectedLayoutSegment: vi.fn() }));

const nav = () => screen.getByRole('navigation', { name: 'Race results' });
const current = () =>
  within(nav())
    .getAllByRole('link')
    .filter(link => link.getAttribute('aria-current') === 'page')
    .map(link => link.textContent);

describe('RaceTabNav', () => {
  it('links the three results tabs of the race', () => {
    vi.mocked(useSelectedLayoutSegment).mockReturnValue(null);
    render(<RaceTabs year={2025} slug="abu-dhabi" />);
    expect(
      within(nav())
        .getAllByRole('link')
        .map(link => [link.textContent, link.getAttribute('href')])
    ).toEqual([
      ['Classification', '/races/2025/abu-dhabi'],
      ['Fastest laps', '/races/2025/abu-dhabi/fastest-laps'],
      ['Championship', '/races/2025/abu-dhabi/championship']
    ]);
  });

  it.each([
    [null, 'Classification'],
    ['fastest-laps', 'Fastest laps'],
    ['championship', 'Championship']
  ])('marks the tab for the segment %s as the current page', (segment, label) => {
    vi.mocked(useSelectedLayoutSegment).mockReturnValue(segment);
    render(<RaceTabs year={2025} slug="abu-dhabi" />);
    expect(current()).toEqual([label]);
  });

  it('follows the segment as Back and Forward change it', () => {
    vi.mocked(useSelectedLayoutSegment).mockReturnValue('championship');
    const { rerender } = render(<RaceTabs year={2025} slug="abu-dhabi" />);
    vi.mocked(useSelectedLayoutSegment).mockReturnValue(null);
    // A new slug, so the compiler doesn't reuse the last render
    rerender(<RaceTabs year={2025} slug="qatar" />);
    expect(current()).toEqual(['Classification']);
    expect(screen.getByRole('link', { name: 'Classification' })).toHaveClass('text-text');
  });

  it('has a skeleton with the same labels and no links', () => {
    const { container } = render(<RaceTabsSkeleton />);
    expect(container).toHaveTextContent('ClassificationFastest lapsChampionship');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
