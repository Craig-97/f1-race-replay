import { ComponentType } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStoreProvider } from '~/state/replay';
import { ReplayStage } from '../ReplayStage';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const connection = vi.hoisted(() => ({ down: true }));

/* A download that fails while the connection is down, as `import()` rejects */
vi.mock('../DriverPanel', async importOriginal => {
  const own = await importOriginal<{ DriverPanel: ComponentType }>();
  return {
    get DriverPanel() {
      if (connection.down) throw new Error('Failed to load chunk');
      return own.DriverPanel;
    }
  };
});

describe('ReplayExtras', () => {
  it('says when a panel’s code didn’t load, and gets it on Try again', async () => {
    render(
      <ReplayStoreProvider timeline={decodeTimeline(sampleTimeline)}>
        <ReplayStage header={null} raceName="Test GP" />
      </ReplayStoreProvider>
    );
    await vi.dynamicImportSettled();
    await act(async () => undefined);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /Driver 2/ }));
    const panel = screen.getByRole('region', { name: 'Driver 2' });
    // What the row's `aria-controls` points to
    expect(panel).toHaveAttribute('id', 'driver-panel');
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load this panel');
    const again = await screen.findByRole('button', { name: 'Try again' });

    await user.click(again);
    expect(await screen.findByRole('button', { name: 'Try again' })).toHaveFocus();

    connection.down = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(screen.getByRole('region', { name: 'Driver 2' })).toHaveTextContent('D2');
  });
});
