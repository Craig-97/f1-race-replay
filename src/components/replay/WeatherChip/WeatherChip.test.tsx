import { act, render, screen } from '@testing-library/react';
import { MotionConfig } from 'motion/react';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { WeatherChip } from './WeatherChip';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

// Dry at 0 s (22.1° air, 86%), raining from 60 s; the track's north is -90 (up is west)
const timeline = decodeTimeline(sampleTimeline);

const renderChip = (source = timeline) => {
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  render(
    <ReplayStoreProvider timeline={source}>
      <Capture />
      <WeatherChip />
    </ReplayStoreProvider>
  );
  return store!;
};

describe('WeatherChip', () => {
  it('reads as one sentence, without Rain while it is dry', () => {
    renderChip();

    expect(screen.getByText(/^Weather:/)).toHaveTextContent(
      'Weather: air 22°C, track 27°C, humidity 86%, wind 1.4 metres per second from the south-west.'
    );
    expect(screen.queryByText('Rain')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('follows the replay: the later reading says raining, seeking back drops Rain', async () => {
    const store = renderChip();

    act(() => store.getState().seek(61));
    expect(await screen.findByText('Rain')).toBeInTheDocument();
    expect(screen.getByText(/^Weather: raining, air 22°C/)).toBeInTheDocument();
    expect(screen.getByText('1.2')).toBeInTheDocument();

    act(() => store.getState().seek(0));
    expect(screen.getByText(/^Weather: air/)).toBeInTheDocument();
  });

  it('still says Rain with reduced motion', async () => {
    let store: ReplayStore | undefined;
    const Capture = () => {
      store = useReplayStoreApi();
      return null;
    };
    render(
      <MotionConfig reducedMotion="always">
        <ReplayStoreProvider timeline={timeline}>
          <Capture />
          <WeatherChip />
        </ReplayStoreProvider>
      </MotionConfig>
    );

    act(() => store!.getState().seek(61));
    expect(await screen.findByText('Rain')).toBeInTheDocument();
    expect(screen.getByText(/^Weather: raining/)).toBeInTheDocument();
  });

  it('points the arrow downwind on the drawn map', () => {
    renderChip();

    // 225° from, north -90: (-90 + 225 + 180) % 360 = 315
    expect(document.querySelector('svg[data-angle]')).toHaveAttribute('data-angle', '315');
  });

  it('renders nothing for a race without weather', () => {
    renderChip(decodeTimeline({ ...sampleTimeline, weather: [] }));

    expect(screen.queryByText(/^Weather:/)).not.toBeInTheDocument();
  });
});
