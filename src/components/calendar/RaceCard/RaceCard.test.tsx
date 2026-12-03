import { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import { RaceCard } from './RaceCard';
import { makeRace, squareOutline } from '~/test/races';

const renderCard = (props: ComponentProps<typeof RaceCard>) =>
  render(
    <ol>
      <RaceCard {...props} />
    </ol>
  );

describe('RaceCard', () => {
  it('links a finished race to its race page, named with round and winner', () => {
    renderCard({ race: makeRace(), outline: squareOutline, index: 0 });
    const link = screen.getByRole('link', {
      name: 'Abu Dhabi Grand Prix, Round 24, winner VER'
    });
    expect(link).toHaveAttribute('href', '/races/2025/abu-dhabi');
    expect(link).toHaveTextContent('Round 24');
    expect(link).toHaveTextContent('7 Dec');
    expect(link).toHaveTextContent('Yas Marina Circuit, United Arab Emirates');
    expect(link).toHaveTextContent('WinnerVER');
  });

  it.each([
    ['upcoming', 'Upcoming'],
    ['pending', 'Results soon']
  ] as const)('shows a %s race without a link or winner', (status, label) => {
    renderCard({ race: makeRace({ status, winner: undefined }), index: 0 });
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.getByText('Round 24')).toBeInTheDocument();
    expect(screen.queryByText('Winner')).not.toBeInTheDocument();
  });

  it('shows a cancelled race without a round or link', () => {
    renderCard({
      race: makeRace({ status: 'cancelled', round: null, slug: null, winner: undefined }),
      index: 0
    });
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.queryByText(/Round/)).not.toBeInTheDocument();
  });

  it('draws the circuit when there is an outline, and nothing when there is none', () => {
    const { container, unmount } = renderCard({
      race: makeRace(),
      outline: squareOutline,
      index: 0
    });
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    unmount();
    const { container: bare } = renderCard({ race: makeRace(), index: 0 });
    expect(bare.querySelector('svg')).toBeNull();
  });
});
