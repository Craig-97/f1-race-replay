import { act, render, screen } from '@testing-library/react';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { ReplayStatus } from './ReplayStatus';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

// Lights out at 10 s, laps from 10, 40 and 70 s, Safety Car 20–30 s, chequered flag at 80 s
const timeline = decodeTimeline(sampleTimeline);

const Capture = ({ onStore }: { onStore: (store: ReplayStore) => void }) => {
  onStore(useReplayStoreApi());
  return null;
};

const renderStatus = () => {
  let store: ReplayStore | undefined;
  render(
    <ReplayStoreProvider timeline={timeline}>
      <Capture onStore={captured => (store = captured)} />
      <ReplayStatus />
    </ReplayStoreProvider>
  );
  return store!;
};

const lap = () => screen.getByText(/^Lap/).textContent;

describe('ReplayStatus', () => {
  it('shows the lap, the countdown to lights out and green', () => {
    renderStatus();

    expect(lap()).toBe('Lap 1 / 3');
    expect(screen.getByText('Race clock:').parentElement).toHaveTextContent(
      'Race clock: Lights out in 0:10'
    );
    expect(screen.getByRole('status')).toHaveTextContent('Track status: Green');
  });

  it('follows the replay: Safety Car, then the chequered flag on the last lap', async () => {
    const store = renderStatus();

    act(() => store.getState().seek(25));
    expect(screen.getByRole('status')).toHaveTextContent('Safety Car');
    // Motion writes the clock text on its next frame
    expect(await screen.findByText('0:00:15')).toBeInTheDocument();

    act(() => store.getState().seek(85));
    expect(lap()).toBe('Lap 3 / 3');
    expect(screen.getByRole('status')).toHaveTextContent('Chequered flag');
  });
});
