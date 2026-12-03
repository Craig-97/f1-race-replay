import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SeasonTabs } from './SeasonTabs';

describe('SeasonTabs', () => {
  it('links every season and marks the one on screen as the current page', () => {
    render(<SeasonTabs years={[2023, 2024, 2025, 2026]} active={2025} />);
    expect(screen.getByRole('navigation', { name: 'Seasons' })).toBeInTheDocument();
    for (const year of [2023, 2024, 2025, 2026]) {
      expect(screen.getByRole('link', { name: String(year) })).toHaveAttribute(
        'href',
        `/races/${year}`
      );
    }
    expect(screen.getByRole('link', { name: '2025' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: '2024' })).not.toHaveAttribute('aria-current');
  });

  it('keeps the current page on the season shown until the page changes', async () => {
    const { rerender } = render(<SeasonTabs years={[2024, 2025]} active={2025} />);
    // jsdom can't navigate; Next's router would
    const stopNavigation = (event: MouseEvent) => event.preventDefault();
    document.addEventListener('click', stopNavigation);
    await userEvent.click(screen.getByRole('link', { name: '2024' }));
    expect(screen.getByRole('link', { name: '2025' })).toHaveAttribute('aria-current', 'page');
    document.removeEventListener('click', stopNavigation);
    rerender(<SeasonTabs years={[2024, 2025]} active={2024} />);
    expect(screen.getByRole('link', { name: '2024' })).toHaveAttribute('aria-current', 'page');
  });
});
