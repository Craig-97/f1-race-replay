import { render, screen } from '@testing-library/react';
import { SiteFooter } from './SiteFooter';

describe('SiteFooter', () => {
  it('shows the unofficial-project disclaimer with a link to OpenF1', () => {
    render(<SiteFooter />);
    expect(screen.getByRole('contentinfo')).toHaveTextContent(
      'Unofficial fan project. Not associated with Formula 1. Data from OpenF1.'
    );
    expect(screen.getByRole('link', { name: 'OpenF1' })).toHaveAttribute(
      'href',
      'https://openf1.org'
    );
  });
});
