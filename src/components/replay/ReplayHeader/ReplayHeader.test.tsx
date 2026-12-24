import { render, screen } from '@testing-library/react';
import { ReplayHeader } from './ReplayHeader';
import { makeRace } from '~/test/races';

describe('ReplayHeader', () => {
  it('links back to the race page and titles the page with the race', () => {
    render(<ReplayHeader race={makeRace()} backHref="/races/2025/abu-dhabi" />);

    expect(screen.getByRole('link', { name: /Abu Dhabi Grand Prix/ })).toHaveAttribute(
      'href',
      '/races/2025/abu-dhabi'
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Abu Dhabi Grand Prix Replay'
    );
    expect(screen.getByText('Round 24 · 7 Dec 2025')).toBeInTheDocument();
  });
});
