import { act, render, screen } from '@testing-library/react';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { RaceStatus } from './RaceStatus';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

// Lights out at 10 s, laps from 10, 40 and 70 s, Safety Car 20–30 s, chequered flag at 80 s
const timeline = decodeTimeline(sampleTimeline);

const Capture = ({ onStore }: { onStore: (store: ReplayStore) => void }) => {
  onStore(useReplayStoreApi());
  return null;
};

const renderStatus = (variant: 'tower' | 'bar') => {
  let store: ReplayStore | undefined;
  render(
    <ReplayStoreProvider timeline={timeline}>
      <Capture onStore={captured => (store = captured)} />
      <RaceStatus variant={variant} />
    </ReplayStoreProvider>
  );
  return store!;
};

describe('RaceStatus', () => {
  it.each(['tower', 'bar'] as const)('%s: reads the lap and the status', variant => {
    renderStatus(variant);

    expect(screen.getByText('Lap 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Track status: Green');
  });

  it('follows the replay: Safety Car, then the chequered flag on the last lap', () => {
    const store = renderStatus('tower');

    act(() => store.getState().seek(25));
    expect(screen.getByRole('status')).toHaveTextContent('Safety Car');

    act(() => store.getState().seek(85));
    expect(screen.getByText('Lap 3 of 3')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Chequered flag');
  });
});
