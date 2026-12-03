import { render, screen } from '@testing-library/react';
import { SeasonBackLink } from './SeasonBackLink';

const params = vi.hoisted(() => ({ year: '2025' }));
vi.mock('next/navigation', () => ({ useParams: () => params }));

describe('SeasonBackLink', () => {
  it('goes back to a season we show', () => {
    params.year = '2025';
    render(<SeasonBackLink years={[2024, 2025]} />);
    expect(screen.getByRole('link', { name: 'All 2025 races' })).toHaveAttribute(
      'href',
      '/races/2025'
    );
  });

  it.each(['2022', 'abc', '02025'])('goes to the calendar for "%s"', year => {
    params.year = year;
    render(<SeasonBackLink years={[2024, 2025]} />);
    expect(screen.getByRole('link', { name: 'Go to the calendar' })).toHaveAttribute('href', '/');
  });
});
