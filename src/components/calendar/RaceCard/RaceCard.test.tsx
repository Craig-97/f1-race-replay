import { ComponentProps } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { useTopLanding } from '~/hooks';
import { RaceCard } from './RaceCard';
import { makeRace, squareOutline } from '~/test/races';

const router = vi.hoisted(() => ({ prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

// Shows what the card tells the router, which a real link keeps to itself. A click navigates
vi.mock('next/link', () => ({
  default: ({
    transitionTypes,
    scroll,
    onNavigate,
    ...props
  }: ComponentProps<'a'> & {
    transitionTypes?: string[];
    scroll?: boolean;
    onNavigate?: () => void;
  }) => (
    <a
      {...props}
      data-types={transitionTypes?.join()}
      data-scroll={String(scroll)}
      onClick={event => {
        event.preventDefault();
        onNavigate?.();
      }}
    />
  )
}));

const Arrival = () => {
  useTopLanding();
  return null;
};

const renderCard = (props: ComponentProps<typeof RaceCard>) =>
  render(
    <ol>
      <RaceCard {...props} />
    </ol>
  );

describe('RaceCard', () => {
  beforeEach(() => {
    router.prefetch.mockClear();
  });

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

  it('links a weekend under way, which has sessions to show before its race', () => {
    const race = makeRace({ status: 'upcoming', winner: undefined });
    renderCard({ race, underWay: true, index: 0 });
    const link = screen.getByRole('link', {
      name: 'Abu Dhabi Grand Prix, Round 24, weekend under way'
    });
    expect(link).toHaveTextContent('Weekend under way');
  });

  it('says the result is soon, on a link to the weekend’s sessions, once the race has been run', () => {
    renderCard({
      race: makeRace({ status: 'pending', winner: undefined }),
      underWay: true,
      index: 0
    });
    const link = screen.getByRole('link', { name: 'Abu Dhabi Grand Prix, Round 24, results soon' });
    expect(link).toHaveTextContent('Results soon');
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

  it('tags its navigation as a card’s, for the circuit to morph', () => {
    renderCard({ race: makeRace(), outline: squareOutline, index: 0 });
    expect(screen.getByRole('link')).toHaveAttribute('data-types', 'race-card');
  });

  it.each([
    ['the pointer enters', fireEvent.pointerEnter],
    ['it takes keyboard focus', fireEvent.focus],
    ['it is touched', fireEvent.touchStart]
  ])('asks for the race’s own header only once %s', (_, intend) => {
    renderCard({ race: makeRace(), outline: squareOutline, index: 0 });
    expect(router.prefetch).not.toHaveBeenCalled();

    intend(screen.getByRole('link'));

    expect(router.prefetch).toHaveBeenCalledExactlyOnceWith('/races/2025/abu-dhabi', {
      kind: 'full'
    });
  });

  it('lands its race page at the top, scrolling nothing itself', () => {
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    renderCard({ race: makeRace(), outline: squareOutline, index: 0 });
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('data-scroll', 'false');

    fireEvent.click(link);
    expect(scrollTo).not.toHaveBeenCalled();
    window.history.pushState(null, '', '/races/2025/abu-dhabi');
    render(<Arrival />);

    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: 'instant' });
    window.history.pushState(null, '', '/');
    vi.unstubAllGlobals();
  });
});
