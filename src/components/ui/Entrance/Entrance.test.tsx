import { render, screen } from '@testing-library/react';
import { EntranceItem } from '../EntranceItem';
import { Entrance } from './Entrance';

describe('Entrance', () => {
  it('renders its items visible in the server HTML, animated by CSS classes', () => {
    render(
      <Entrance>
        <EntranceItem>
          <h1>2026 Season</h1>
        </EntranceItem>
        <EntranceItem>
          <p>Pick a Grand Prix</p>
        </EntranceItem>
      </Entrance>
    );
    const heading = screen.getByRole('heading', { name: '2026 Season' });
    // No inline opacity: nothing waits for JavaScript to become visible
    expect(heading.parentElement).toHaveClass('entrance-item');
    expect(heading.parentElement).not.toHaveAttribute('style');
    expect(heading.parentElement?.parentElement).toHaveClass('entrance');
    expect(screen.getByText('Pick a Grand Prix')).toBeInTheDocument();
  });
});
