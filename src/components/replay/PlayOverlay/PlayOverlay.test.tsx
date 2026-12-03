import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { PlayOverlay } from './PlayOverlay';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const timeline = decodeTimeline(sampleTimeline);

const Capture = ({ onStore }: { onStore: (store: ReplayStore) => void }) => {
  onStore(useReplayStoreApi());
  return null;
};

const renderOverlay = () => {
  let store: ReplayStore | undefined;
  render(
    <ReplayStoreProvider timeline={timeline}>
      <Capture onStore={captured => (store = captured)} />
      <PlayOverlay />
    </ReplayStoreProvider>
  );
  return store!;
};

// Hidden from screen readers and Tab: the controls' Play button is the one they reach
const overlay = () => screen.queryByRole('button', { hidden: true });

describe('PlayOverlay', () => {
  it('plays from the grid, then goes away', async () => {
    const store = renderOverlay();
    expect(overlay()).toHaveAttribute('tabindex', '-1');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    await userEvent.click(overlay()!);

    expect(store.getState().playing).toBe(true);
    await waitFor(() => expect(overlay()).not.toBeInTheDocument());
  });

  it('shows only while waiting on the grid', async () => {
    const store = renderOverlay();

    act(() => store.getState().seek(30));
    await waitFor(() => expect(overlay()).not.toBeInTheDocument());

    act(() => store.getState().seek(0));
    expect(overlay()).toBeInTheDocument();
  });
});
