import { render, screen } from '@testing-library/react';
import NotFound from './not-found';

describe('NotFound', () => {
  it('says the page is missing and links back to the calendar', () => {
    render(<NotFound />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Off the racing line');
    expect(screen.getByRole('link', { name: 'Go to the calendar' })).toHaveAttribute('href', '/');
  });
});
