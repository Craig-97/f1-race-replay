import { render, screen } from '@testing-library/react';
import { SeasonBackLink } from './SeasonBackLink';

const params = vi.hoisted((): { year?: string; slug?: string } => ({}));
vi.mock('next/navigation', () => ({ useParams: () => params }));

const given = (next: typeof params) => {
  delete params.year;
  delete params.slug;
  Object.assign(params, next);
};

describe('SeasonBackLink', () => {
  it('goes back to the season of a race that isn’t there', () => {
    given({ year: '2025', slug: 'not-a-race' });
    render(<SeasonBackLink />);
    expect(screen.getByRole('link', { name: 'All 2025 races' })).toHaveAttribute(
      'href',
      '/races/2025'
    );
  });

  it.each(['2022', 'abc', '02025'])('goes to the calendar below the year "%s"', year => {
    given({ year, slug: 'abu-dhabi' });
    render(<SeasonBackLink />);
    expect(screen.getByRole('link', { name: 'Go to the calendar' })).toHaveAttribute('href', '/');
  });

  // The season page is only missing for a year we don't show
  it('goes to the calendar from a season page', () => {
    given({ year: '2025' });
    render(<SeasonBackLink />);
    expect(screen.getByRole('link', { name: 'Go to the calendar' })).toHaveAttribute('href', '/');
  });
});
