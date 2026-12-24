import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QUALIFYING_SESSION } from '~/lib/qualifying';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, SPEEDS, useReplayStoreApi } from '~/state/replay';
import { ReplayEngine } from '../../replay/ReplayEngine';
import { ReplayPlayer } from '../../replay/ReplayPlayer';
import { QualifyingPlayer } from './QualifyingPlayer';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';
import { recordedQualifying } from '~/test/qualifying';

const recorded = recordedQualifying('british2026');

const respond = (body: unknown, status = 200) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(body), { status }))
  );

/* The whole player, as the page mounts it */
const renderScreen = async (Player: typeof QualifyingPlayer = QualifyingPlayer) => {
  const view = render(
    <QueryClientProvider client={new QueryClient()}>
      <Player sessionKey={1} raceName="British Grand Prix Qualifying" header={<h1>Header</h1>} />
    </QueryClientProvider>
  );
  await screen.findByRole('img', { name: /Track map/ });
  await vi.dynamicImportSettled();
  await act(async () => undefined);
  return view;
};

const slider = () => screen.getByRole('slider', { name: 'Timeline' });

describe('the qualifying replay screen', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('has a part, its clock and best times where a race has laps', async () => {
    respond(recorded);
    await renderScreen();
    expect(screen.getAllByText('Q1').length).toBeGreaterThan(0);
    expect(slider()).toHaveAttribute('aria-valuetext', 'Q1, 18:00 left');
    expect(screen.getByRole('list', { name: 'Best times' })).toBeInTheDocument();
    expect(screen.queryByText(/^Lap /)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Session feed' })).toBeInTheDocument();
  });

  it('steps from part to part by keyboard, and to each end', async () => {
    respond(recorded);
    await renderScreen();
    const user = userEvent.setup();
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
    expect(slider()).toHaveAttribute('aria-valuetext', 'Q2, 15:00 left');
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
    expect(slider()).toHaveAttribute('aria-valuetext', 'Q3, 13:00 left');
    act(() => slider().focus());
    await user.keyboard('{End}');
    expect(slider()).toHaveAttribute('aria-valuetext', 'Q3, 0:00 left');
    await user.keyboard('{Home}');
    expect(slider()).toHaveAttribute('aria-valuetext', 'Q1, 18:00 left');
  });

  it('opens a driver’s laps, out laps and deleted ones marked', async () => {
    respond(recorded);
    await renderScreen();
    const user = userEvent.setup();
    act(() => slider().focus());
    await user.keyboard('{End}');
    await user.click(screen.getByRole('button', { name: /Driver 27/ }));
    const panel = screen.getByRole('region', { name: 'Driver 27' });
    // Hülkenberg's 1:29.945 in Q2, deleted for track limits
    expect(
      within(panel).getByRole('row', { name: /^11\s*Deleted.*1:29\.945/ })
    ).toBeInTheDocument();
    expect(within(panel).getAllByRole('row', { name: /Out lap/ }).length).toBeGreaterThan(1);
  });

  it('has none of a race’s start lights', async () => {
    const lamps = (container: HTMLElement) => container.querySelectorAll('[data-lit]').length;
    // A race shows them once the clock is just before lights out
    respond(sampleTimeline);
    const race = await renderScreen(ReplayPlayer);
    act(() => slider().focus());
    await userEvent.keyboard('{ArrowRight}{ArrowLeft}{ArrowRight}');
    await vi.waitFor(() => expect(lamps(race.container)).toBeGreaterThan(0));
    race.unmount();

    respond(recorded);
    const { container } = await renderScreen();
    act(() => slider().focus());
    await userEvent.keyboard('{ArrowRight}{ArrowLeft}{ArrowRight}');
    expect(lamps(container)).toBe(0);
  });

  it('offers no start sounds to mute', async () => {
    // A race does, before its start
    respond(sampleTimeline);
    const race = await renderScreen(ReplayPlayer);
    expect(screen.getByRole('button', { name: 'Mute sound' })).toHaveAccessibleDescription(
      /Start sounds/
    );
    race.unmount();

    // This one has no team radio either, so there is nothing to hear
    respond(recorded);
    await renderScreen();
    expect(screen.queryByRole('button', { name: 'Mute sound' })).not.toBeInTheDocument();
  });

  it('says so when the session can’t be replayed', async () => {
    respond({ error: 'not-replayable' }, 409);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <QualifyingPlayer sessionKey={2} raceName="Qualifying" header={<h1>Header</h1>} />
      </QueryClientProvider>
    );
    expect(await screen.findByText(/session isn’t complete enough to replay/)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Best times' })).not.toBeInTheDocument();
  });
});

describe('playing on from one part to the next', () => {
  const timeline = decodeTimeline(recorded);
  const [q1, q2] = timeline.qualifying!.parts;

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout']
    });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(SPEEDS.map(speed => [speed]))('goes straight into Q2 at %i×', speed => {
    let store: ReplayStore | undefined;
    const Capture = () => {
      store = useReplayStoreApi();
      return null;
    };
    render(
      <ReplayStoreProvider timeline={timeline} session={QUALIFYING_SESSION}>
        <Capture />
        <ReplayEngine startSounds={false} />
      </ReplayStoreProvider>
    );
    const state = store!.getState();
    act(() => {
      state.seek(q1.end / 10 - speed);
      state.setSpeed(speed);
      state.play();
    });
    expect(store!.getState().tower).toMatchObject({ part: 0, left: 0 });

    act(() => vi.advanceTimersByTime(2000));

    const { tower, clock } = store!.getState();
    expect(clock.get() * 10).toBeGreaterThan(q1.end);
    expect(clock.get() * 10).toBeLessThan(q2.end);
    expect(tower.part).toBe(1);
    expect(tower.left).toBeGreaterThan(15 * 60 - 2 * speed);
  });
});
