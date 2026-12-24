import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getSoundSnapshot, setSoundMuted } from '~/lib/preferences';
import { decodeTimeline, ReplayTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { PlayPauseButton } from '../PlayPauseButton';
import { SoundToggle } from './SoundToggle';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

// lightsOut is 10, so the button stays until t = 11 in a race with no team radio
const renderToggle = (radio: ReplayTimeline['radio'] = []) => {
  const timeline = decodeTimeline({ ...sampleTimeline, radio });
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  render(
    <ReplayStoreProvider timeline={timeline}>
      <Capture />
      <SoundToggle />
      <PlayPauseButton />
    </ReplayStoreProvider>
  );
  return store!;
};

const button = () => screen.queryByRole('button', { name: 'Mute sound' });
const play = () => screen.getByRole('button', { name: 'Play' });
const gone = () => waitFor(() => expect(button()).not.toBeInTheDocument(), { timeout: 3000 });

describe('SoundToggle', () => {
  beforeEach(() => {
    localStorage.clear();
    setSoundMuted(false);
  });

  it('starts with sound on, named and described for screen readers', () => {
    renderToggle();

    expect(button()).toHaveAttribute('aria-pressed', 'false');
    expect(button()).toHaveAccessibleDescription('Start sounds play at 1× and 2×.');
    expect(button()).toHaveAttribute('title', 'Mute sound');
  });

  it('toggles with Enter and Space, keeps its name, and saves the setting', async () => {
    const user = userEvent.setup();
    renderToggle();

    button()!.focus();
    await user.keyboard('{Enter}');
    expect(button()).toHaveAttribute('aria-pressed', 'true');
    expect(button()).toHaveAttribute('title', 'Unmute sound');
    expect(localStorage.getItem('f1-replay.sound.v1')).toBe('off');

    await user.keyboard(' ');
    expect(button()).toHaveAttribute('aria-pressed', 'false');
    expect(getSoundSnapshot()).toBe('on');
  });

  it('opens muted when it was saved muted', () => {
    setSoundMuted(true);
    renderToggle();

    expect(button()).toHaveAttribute('aria-pressed', 'true');
  });

  it('is there until one second after lights out, and back whenever the replay is before that', async () => {
    const store = renderToggle();
    expect(button()).toBeInTheDocument();

    act(() => store.getState().seek(10.5));
    expect(button()).toBeInTheDocument();

    act(() => store.getState().seek(11));
    await gone();

    act(() => store.getState().seek(0));
    expect(button()).toBeInTheDocument();
  });

  it('leaves on time after a click, handing focus to Play', async () => {
    const user = userEvent.setup();
    const store = renderToggle();
    await user.click(button()!);
    expect(button()).toHaveFocus();

    act(() => store.getState().seek(11));
    expect(play()).toHaveFocus();
    await gone();
    expect(play()).toHaveFocus();
  });

  it('leaves on time when Tabbed to, and cannot take focus back on its way out', async () => {
    const user = userEvent.setup();
    const store = renderToggle();
    await user.tab();
    expect(button()).toHaveFocus();

    act(() => store.getState().seek(30));
    expect(play()).toHaveFocus();
    expect(button()).toHaveAttribute('inert');

    // Back before the start while it is still leaving: usable again
    act(() => store.getState().seek(0));
    expect(button()).not.toHaveAttribute('inert');
  });

  it('stays all through a race with team radio, which it mutes too', () => {
    const store = renderToggle(sampleTimeline.radio);
    expect(button()).toHaveAccessibleDescription('Start sounds and team radio play at 1× and 2×.');

    act(() => store.getState().seek(60));
    expect(button()).not.toHaveAttribute('inert');
  });

  it('leaves focus alone when it is somewhere else', async () => {
    const store = renderToggle();

    act(() => store.getState().seek(30));
    await gone();

    expect(document.body).toHaveFocus();
  });
});
