import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { TimingTower } from './TimingTower';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const timeline = decodeTimeline(sampleTimeline);

const renderTower = (shown = timeline) => {
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  render(
    <ReplayStoreProvider timeline={shown}>
      <TimingTower />
      <Capture />
    </ReplayStoreProvider>
  );
  return store!;
};

const rows = () =>
  within(screen.getByRole('list', { name: 'Running order' }))
    .getAllByRole('button')
    .map(button => button.textContent);

describe('TimingTower', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists every car in grid order, with the leader marked', () => {
    renderTower();

    expect(rows()).toEqual([
      '1Surname 1Driver 1LeaderMMedium tyres',
      '2Surname 2Driver 2–No interval?Unknown tyres',
      '3Surname 3Driver 3–No intervalSSoft tyres',
      '4Surname 4Driver 4–No interval?Unknown tyres'
    ]);
  });

  it('follows the store’s tower: order, intervals, PIT and OUT', () => {
    const store = renderTower();

    act(() => store.getState().seek(52));

    expect(rows()).toEqual([
      '1Surname 1Driver 1Fastest lapLeaderMMedium tyres',
      '2Surname 3Driver 35s5 second penalty to servePITHHard tyres',
      '3Surname 4Driver 4–No interval?Unknown tyres',
      '4Surname 2Driver 2OUT?Unknown tyres'
    ]);
  });

  it('lights up the row of a new fastest lap, its time in place of the gap', () => {
    // Car 3 beats car 1's lap at 80 s
    const lapTimes = { ...sampleTimeline.lapTimes, 3: [[2, 5000]] as [number, number][] };
    const store = renderTower(decodeTimeline({ ...sampleTimeline, lapTimes }));
    const lit = () => document.querySelector('[data-fastest-sweep]')?.closest('li') ?? null;
    act(() => store.getState().seek(75));
    expect(lit()).toBeNull();

    act(() => store.getState().seek(80));
    expect(lit()).toHaveTextContent('Surname 3');
    expect(lit()).toHaveTextContent('5.000');

    // A long way back and forth again: only the badge
    act(() => store.getState().seek(0));
    act(() => store.getState().seek(80));
    expect(lit()).toBeNull();
    expect(rows().filter(text => text?.includes('Fastest lap'))).toHaveLength(1);
  });

  it('switches between interval and gap to the leader', async () => {
    const store = renderTower();
    act(() => store.getState().seek(4));
    expect(rows()[2]).toContain('+0.8');

    await userEvent.click(screen.getByRole('radio', { name: 'Leader' }));

    expect(store.getState().gapMode).toBe('leader');
    expect(rows()[0]).toContain('Lap 1');
    expect(rows()[2]).toContain('+2.0');
  });

  it('shows how long the tyres have been on, and the places gained or lost', async () => {
    const store = renderTower();
    act(() => store.getState().seek(71));

    await userEvent.click(screen.getByRole('radio', { name: 'Tyres' }));
    expect(rows()).toEqual([
      '1Surname 1Driver 1Fastest lap2 lapsMMedium tyres',
      '2Surname 3Driver 33 lapsHHard tyres',
      '3Surname 4Driver 4–Tyre age unknown?Unknown tyres',
      '4Surname 2Driver 2OUT?Unknown tyres'
    ]);

    await userEvent.click(screen.getByRole('radio', { name: 'Places' }));
    const row = (name: RegExp) => screen.getByRole('button', { name });
    expect(within(row(/Driver 1/)).getByRole('img', { name: 'No change' })).toBeInTheDocument();
    expect(within(row(/Driver 3/)).getByRole('img', { name: 'Up 1 place' })).toBeInTheDocument();
    expect(row(/Driver 2/)).toHaveTextContent('OUT');
  });

  it('shows the classification at the flag, with DSQ', () => {
    const store = renderTower();

    act(() => store.getState().seek(90));

    expect(rows().map(text => text?.slice(0, 10))).toEqual([
      '1Surname 1',
      '2Surname 3',
      '3Surname 2',
      '4Surname 4'
    ]);
    expect(rows()[3]).toContain('DSQ');
  });

  it('highlights a car on hover, and pins it on click, opening the driver panel', async () => {
    const store = renderTower();
    const user = userEvent.setup();
    const car3 = screen.getByRole('button', { name: /Driver 3/ });

    await user.hover(car3);
    expect(store.getState().highlighted).toBe(3);
    await user.unhover(car3);
    expect(store.getState().highlighted).toBeNull();

    // jsdom never matches :hover; the pointer resting on the row after the click does
    const { matches: original } = Element.prototype;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector: string
    ) {
      return selector === ':hover' || original.call(this, selector);
    });
    await user.click(car3);
    expect(store.getState().pinned).toBe(3);
    expect(car3).toHaveAttribute('aria-expanded', 'true');
    expect(car3).toHaveAttribute('aria-controls', 'driver-panel');
    expect(store.getState().highlighted).toBe(3);
    expect(store.getState().pinnedByKeyboard).toBe(false);

    await user.click(car3);
    expect(store.getState().pinned).toBeNull();
    expect(car3).toHaveAttribute('aria-expanded', 'false');
    expect(car3).not.toHaveAttribute('aria-controls');
  });

  it('marks a pin made with Enter as from the keyboard', async () => {
    const store = renderTower();
    const user = userEvent.setup();
    screen.getByRole('button', { name: /Driver 3/ }).focus();

    await user.keyboard('{Enter}');

    expect(store.getState().pinned).toBe(3);
    expect(store.getState().pinnedByKeyboard).toBe(true);
  });

  it('highlights on keyboard focus, but not when a click focuses the row', async () => {
    const store = renderTower();
    const user = userEvent.setup();

    await user.tab();
    await user.tab();
    expect(store.getState().highlighted).toBe(1);
    await user.tab();
    expect(store.getState().highlighted).toBe(2);

    // Browsers don't match :focus-visible after a mouse click; jsdom always does
    const { matches: original } = Element.prototype;
    const matches = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector: string
    ) {
      return selector !== ':focus-visible' && original.call(this, selector);
    });
    const car3 = screen.getByRole('button', { name: /Driver 3/ });
    await user.click(car3);
    await user.click(car3);
    await user.unhover(car3);

    expect(store.getState().pinned).toBeNull();
    expect(store.getState().highlighted).toBeNull();
    matches.mockRestore();
  });

  it('unpins on a second click', async () => {
    const store = renderTower();
    const car2 = screen.getByRole('button', { name: /Driver 2/ });

    await userEvent.click(car2);
    await userEvent.click(car2);

    expect(store.getState().pinned).toBeNull();
  });
});
