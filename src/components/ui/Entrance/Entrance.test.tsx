import { render, screen } from '@testing-library/react';
import { EntranceItem } from '../EntranceItem';
import { Entrance } from './Entrance';

describe('Entrance', () => {
  it('renders its items', () => {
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
    expect(screen.getByRole('heading', { name: '2026 Season' })).toBeInTheDocument();
    expect(screen.getByText('Pick a Grand Prix')).toBeInTheDocument();
  });
});
