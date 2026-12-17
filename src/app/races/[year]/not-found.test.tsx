import { cacheLife, cacheTag } from 'next/cache';
import { render, screen } from '@testing-library/react';
import SeasonNotFound from './not-found';

const params = vi.hoisted((): { year?: string; slug?: string } => ({}));
vi.mock('next/navigation', () => ({ useParams: () => params }));
vi.mock('next/cache', async importActual => ({
  ...(await importActual<object>()),
  cacheLife: vi.fn(),
  cacheTag: vi.fn()
}));

const given = (next: typeof params) => {
  delete params.year;
  delete params.slug;
  Object.assign(params, next);
};

describe('SeasonNotFound', () => {
  it('says the page is missing and links back to the season', () => {
    given({ year: '2024', slug: 'not-a-race' });
    render(<SeasonNotFound />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Off the racing line');
    expect(screen.getByRole('link', { name: 'All 2024 races' })).toHaveAttribute(
      'href',
      '/races/2024'
    );
  });

  // The season page itself is the one that's missing: never link back to it
  it.each(['2022', 'abc', '2025'])('goes to the calendar from the season page /races/%s', year => {
    given({ year });
    render(<SeasonNotFound />);
    expect(screen.getByRole('link', { name: 'Go to the calendar' })).toHaveAttribute('href', '/');
  });

  it.each(['2022', 'abc', '02025'])('goes to the calendar below the year "%s"', year => {
    given({ year, slug: 'abu-dhabi' });
    render(<SeasonNotFound />);
    expect(screen.getByRole('link', { name: 'Go to the calendar' })).toHaveAttribute('href', '/');
  });

  // A race URL in a year we don't show yet still gets its season link
  it('links to a future season from one of its race URLs', () => {
    given({ year: '2099', slug: 'x' });
    render(<SeasonNotFound />);
    expect(screen.getByRole('link', { name: 'All 2099 races' })).toHaveAttribute(
      'href',
      '/races/2099'
    );
  });

  // Next renders it into every page under /races/[year]: loading data here would cost each of
  // them OpenF1 requests and cap their lifetime
  it('loads no data', () => {
    // Never reaches the network, even if the page starts fetching
    const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('No network in tests'));
    onTestFinished(() => fetch.mockRestore());
    given({ year: '2024', slug: 'not-a-race' });

    expect(SeasonNotFound.constructor.name).toBe('Function');
    render(<SeasonNotFound />);
    expect(screen.getByRole('link', { name: 'All 2024 races' })).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
    expect(cacheLife).not.toHaveBeenCalled();
    expect(cacheTag).not.toHaveBeenCalled();
  });
});
