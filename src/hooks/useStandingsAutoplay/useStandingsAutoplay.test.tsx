import { Activity } from 'react';
import { renderToString } from 'react-dom/server';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useStandingsAutoplay } from './useStandingsAutoplay';

const motionState = vi.hoisted(() => ({ reduce: false, see: (): void => undefined }));
const watch = vi.fn();
const stopWatching = vi.fn();

vi.mock('motion/react', async importOriginal => ({
  ...(await importOriginal<object>()),
  useReducedMotion: () => motionState.reduce,
  inView: (...[, onSeen, options]: [Element, () => void, object]) => {
    watch(options);
    motionState.see = onSeen;
    return stopWatching;
  }
}));

const Tables = ({ enabled = true }: { enabled?: boolean }) => {
  const { ref, view, moves, select } = useStandingsAutoplay<HTMLDivElement>({ enabled });
  return (
    <div ref={ref}>
      <p>{`${view} ${moves}`}</p>
      <button onClick={() => select('before')}>before</button>
      <button onClick={() => select('after')}>after</button>
    </div>
  );
};

const shows = (text: string) => expect(screen.getByText(text)).toBeInTheDocument();
const see = () => act(() => motionState.see());
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

// Server HTML painted, then hydrated, with the tables' top at this height
const hardLoad = (top: number) => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top } as DOMRect);
  const container = document.body.appendChild(document.createElement('div'));
  container.innerHTML = renderToString(<Tables />);
  expect(container).toHaveTextContent('after 0');
  return render(<Tables />, { container, hydrate: true });
};

describe('useStandingsAutoplay', () => {
  beforeEach(() => {
    motionState.reduce = false;
    vi.useFakeTimers();
    watch.mockClear();
    stopWatching.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('opens on Before after a client navigation, then plays After once seen', () => {
    render(<Tables />);
    // Arming isn't an animated move
    shows('before 0');
    expect(watch).toHaveBeenCalledWith({ margin: '0px 0px -120px 0px' });
    wait(5000);
    shows('before 0');

    see();
    wait(399);
    shows('before 0');
    wait(1);
    shows('after 1');
    expect(stopWatching).toHaveBeenCalled();
  });

  it('stays on After on a hard load with the tables on screen', () => {
    hardLoad(300);
    shows('after 0');
    expect(watch).not.toHaveBeenCalled();
  });

  it('arms on a hard load with the tables below the fold', () => {
    hardLoad(window.innerHeight + 200);
    shows('before 0');
    see();
    wait(400);
    shows('after 1');
  });

  it.each([
    { name: 'reduced motion', reduce: true, enabled: true },
    { name: 'nothing to compare with', reduce: false, enabled: false }
  ])('never arms with $name', ({ reduce, enabled }) => {
    motionState.reduce = reduce;
    render(<Tables enabled={enabled} />);
    shows('after 0');
    expect(watch).not.toHaveBeenCalled();
  });

  it.each(['after', 'before'] as const)(
    'is cancelled by the user choosing %s, even while about to play',
    chosen => {
      render(<Tables />);
      see();
      fireEvent.click(screen.getByRole('button', { name: chosen }));
      shows(`${chosen} 1`);
      wait(5000);
      shows(`${chosen} 1`);
      expect(stopWatching).toHaveBeenCalled();
    }
  );

  it('waits while the page is hidden, and never plays twice', () => {
    const page = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <Tables />
      </Activity>
    );
    const { rerender } = render(page('visible'));
    see();
    // Left before it played: the pending switch is dropped and it keeps waiting
    rerender(page('hidden'));
    wait(5000);
    rerender(page('visible'));
    shows('before 0');
    expect(watch).toHaveBeenCalledTimes(2);

    see();
    wait(400);
    shows('after 1');
    rerender(page('hidden'));
    rerender(page('visible'));
    shows('after 1');
    expect(watch).toHaveBeenCalledTimes(2);
  });
});
