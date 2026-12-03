import { render, screen } from '@testing-library/react';
import { SiteHeader } from './SiteHeader';

describe('SiteHeader', () => {
  it('links the wordmark home', () => {
    render(<SiteHeader />);
    expect(screen.getByRole('link', { name: 'Race Replay' })).toHaveAttribute('href', '/');
  });

  it('starts with a skip link to the content', () => {
    render(<SiteHeader />);
    const [first] = screen.getAllByRole('link');
    expect(first).toHaveAccessibleName('Skip to content');
    expect(first).toHaveAttribute('href', '#main');
  });
});
