import { render } from '@testing-library/react';
import { MotionValue } from 'motion/react';
import { useScrollReveal } from './useScrollReveal';

const stopWatching = vi.fn();
const motion = vi.hoisted(() => ({ reduce: false }));

vi.mock('motion/react', async importOriginal => ({
  ...(await importOriginal<object>()),
  useReducedMotion: () => motion.reduce,
  // jsdom has no IntersectionObserver: the card never scrolls into view
  inView: () => stopWatching
}));

interface Values {
  opacity: MotionValue<number>;
  y: MotionValue<number>;
  draw: MotionValue<number>;
}

const Card = ({ onValues }: { onValues: (values: Values) => void }) => {
  const { ref, opacity, y, draw } = useScrollReveal<HTMLDivElement>({ delay: 0 });
  onValues({ opacity, y, draw });
  return <div ref={ref} />;
};

describe('useScrollReveal', () => {
  beforeEach(() => {
    motion.reduce = false;
    // Below the fold
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 5000
    } as DOMRect);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hides a card below the fold until it scrolls into view', () => {
    let values: Values | undefined;
    render(<Card onValues={v => (values = v)} />);
    expect(values!.opacity.get()).toBe(0);
    expect(values!.y.get()).toBe(24);
  });

  it('shows a hidden card at once when reduced motion switches on', () => {
    let values: Values | undefined;
    const { rerender } = render(<Card onValues={v => (values = v)} />);
    expect(values!.opacity.get()).toBe(0);

    motion.reduce = true;
    rerender(<Card onValues={v => (values = v)} />);
    expect(values!.opacity.get()).toBe(1);
    expect(values!.y.get()).toBe(0);
    expect(values!.draw.get()).toBe(1);
  });
});
