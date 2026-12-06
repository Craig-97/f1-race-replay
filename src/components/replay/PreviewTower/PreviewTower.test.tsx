import { act, render, screen, within } from '@testing-library/react';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { PreviewTower } from './PreviewTower';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

/* Six cars: at 40 s car 6 goes from sixth to second, and cars 2 to 5 each drop a place */
const numbers = [1, 2, 3, 4, 5, 6];
const timeline = decodeTimeline({
  ...sampleTimeline,
  drivers: numbers.map(number => ({
    ...sampleTimeline.drivers[0],
    number,
    code: `D${number}`,
    name: `Driver ${number}`,
    surname: `Surname ${number}`
  })),
  progress: Object.fromEntries(numbers.map(number => [number, sampleTimeline.progress[1]])),
  positions: [
    ...numbers.map((number): [number, number, number] => [0, number, number]),
    [400, 6, 2],
    ...[2, 3, 4, 5].map((number): [number, number, number] => [400, number, number + 1])
  ],
  pits: [],
  classification: []
});

const renderTower = () => {
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  render(
    <ReplayStoreProvider timeline={timeline}>
      <PreviewTower />
      <Capture />
    </ReplayStoreProvider>
  );
  return store!;
};

const rows = () => within(screen.getByRole('list', { name: 'Top five' })).getAllByRole('listitem');
const names = () => rows().map(row => within(row).getByText(/^Driver/).textContent);

describe('PreviewTower', () => {
  it('lists the top five, with no chip on the grid and no tab stops', () => {
    renderTower();

    expect(names()).toEqual(['Driver 1', 'Driver 2', 'Driver 3', 'Driver 4', 'Driver 5']);
    expect(screen.queryByText(/from the grid/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows places gained and lost since the grid, in words for screen readers', () => {
    const store = renderTower();

    act(() => store.getState().seek(41));

    const [leader, riser, faller] = rows();
    expect(leader).not.toHaveTextContent('from the grid');
    expect(riser).toHaveTextContent('Driver 6');
    expect(within(riser).getByText('+4')).toHaveAttribute('aria-hidden', 'true');
    expect(within(riser).getByText('up 4 places from the grid').parentElement).toHaveClass(
      'text-gain'
    );
    expect(faller).toHaveTextContent('Driver 2');
    expect(within(faller).getByText('−1')).toBeInTheDocument();
    expect(within(faller).getByText('down 1 place from the grid').parentElement).toHaveClass(
      'text-loss'
    );
  });

  it('drops a car that leaves the top five', async () => {
    const store = renderTower();

    act(() => store.getState().seek(41));

    await vi.waitFor(() =>
      expect(names()).toEqual(['Driver 1', 'Driver 6', 'Driver 2', 'Driver 3', 'Driver 4'])
    );
  });
});
