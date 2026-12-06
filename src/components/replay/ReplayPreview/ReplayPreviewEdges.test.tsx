import { Activity } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { openingLapExcerpt, ReplayTimeline } from '~/lib/replay';
import { useIntroStore } from '~/state/intro';
import { ReplayPreview } from './ReplayPreview';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

/* The preview is on screen as soon as it is watched */
vi.mock('motion/react', async importOriginal => ({
  ...(await importOriginal<object>()),
  useReducedMotion: () => false,
  inView: (...[, onEnter]: [Element, () => () => void]) => {
    queueMicrotask(() => onEnter());
    return () => undefined;
  }
}));

const preview = ({
  excerpt = openingLapExcerpt(sampleTimeline),
  hidden = false
}: { excerpt?: ReplayTimeline; hidden?: boolean } = {}) => (
  <Activity mode={hidden ? 'hidden' : 'visible'}>
    <ReplayPreview excerpt={excerpt} raceName="Qatar Grand Prix" year={2026} />
  </Activity>
);

const wait = (ms: number) => act(() => new Promise<void>(resolve => setTimeout(resolve, ms)));

/* The race clock as text, and as seconds since lights out (negative before it) */
const raceClock = () => screen.getByText('Race clock:').parentElement!.textContent!;
const seconds = () => {
  const [, before, ...parts] = /(Lights out in )?(\d+(?::\d\d)+)$/.exec(raceClock())!;
  const total = parts[0].split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
  return before ? -total : total;
};
const reaches = (target: number) =>
  vi.waitFor(() => expect(seconds()).toBeGreaterThanOrEqual(target), {
    timeout: 5000,
    interval: 20
  });

describe('ReplayPreview in a loaded page', () => {
  const fetchMock = vi.fn();
  const audio = vi.fn();

  beforeEach(() => {
    useIntroStore.getState().drop();
    fetchMock.mockClear();
    audio.mockClear();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('AudioContext', audio);
    vi.stubGlobal('webkitAudioContext', audio);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    useIntroStore.setState(useIntroStore.getInitialState());
  });

  // AC10 and AC17: the preview plays from its prop alone, and silently
  it('plays through lights out without fetching anything or making an AudioContext', async () => {
    render(preview());
    expect(seconds()).toBe(-3);

    await reaches(2);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(audio).not.toHaveBeenCalled();
  });

  // AC5 and AC8: the pause button's own choice, kept by the preview, not just the hook's input
  it('keeps the visitor’s pause, and the moment, through hiding the route', async () => {
    const view = render(preview());
    await reaches(0);
    fireEvent.click(screen.getByRole('button', { name: 'Pause preview' }));
    await wait(100);
    const paused = raceClock();

    view.rerender(preview({ hidden: true }));
    await wait(300);
    view.rerender(preview());
    await wait(600);

    expect(screen.getByRole('button', { name: 'Play preview' })).toBeInTheDocument();
    expect(raceClock()).toBe(paused);
  });

  it('resumes a playing preview from where the route was left', async () => {
    const view = render(preview());
    await reaches(2);

    view.rerender(preview({ hidden: true }));
    await wait(100);
    const left = seconds();
    // 6 s of replay, had it kept playing
    await wait(1200);
    view.rerender(preview());
    await wait(50);

    expect(screen.getByRole('button', { name: 'Pause preview' })).toBeInTheDocument();
    expect(seconds() - left).toBeLessThanOrEqual(2);
    await reaches(left + 3);
  });

  // A car that never started has no position samples: no dot, and no place near the front
  it('takes a non-starter with no position data off the map and to the bottom', () => {
    const excerpt = openingLapExcerpt({
      ...sampleTimeline,
      progress: { ...sampleTimeline.progress, 2: [] }
    });

    const { container } = render(preview({ excerpt }));

    const rows = within(screen.getByRole('list', { name: 'Top five' })).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Driver 1');
    // Below every car still running: only the disqualified car, also gone, may share the bottom
    expect(rows.slice(2).some(row => row.textContent?.includes('Driver 2'))).toBe(true);
    expect(rows[1]).toHaveTextContent('Driver 3');
    const dot = container.querySelector<SVGElement>('[data-driver="2"]');
    expect(dot === null || dot.style.opacity === '0').toBe(true);
  });
});
