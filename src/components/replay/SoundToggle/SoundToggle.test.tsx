import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getSoundSnapshot, setSoundMuted } from '~/lib/preferences';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { SoundToggle } from './SoundToggle';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

// lightsOut is 10, so the button stays until t = 11
const timeline = decodeTimeline(sampleTimeline);

const renderToggle = () => {
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  render(
    <ReplayStoreProvider timeline={timeline}>
      <Capture />
      <SoundToggle />
    </ReplayStoreProvider>
  );
  return store!;
};

const button = () => screen.queryByRole('button', { name: 'Mute sound' });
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

  it('stays while it has focus, from Tab or a click, and goes once focus moves on', async () => {
    const user = userEvent.setup();
    const store = renderToggle();
    await user.tab();
    expect(button()).toHaveFocus();

    act(() => store.getState().seek(30));
    await new Promise(resolve => setTimeout(resolve, 600));
    expect(button()).toBeInTheDocument();
    expect(button()).toHaveFocus();

    await user.tab();
    await gone();

    act(() => store.getState().seek(8));
    await user.click(button()!);
    act(() => store.getState().seek(30));
    await new Promise(resolve => setTimeout(resolve, 600));
    expect(button()).toHaveFocus();
  });

  it('stays when the window loses focus, and goes once focus really moves on', async () => {
    const user = userEvent.setup();
    const store = renderToggle();
    await user.tab();
    act(() => store.getState().seek(30));

    const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    act(() => button()!.blur());
    await new Promise(resolve => setTimeout(resolve, 600));
    expect(button()).toBeInTheDocument();

    hasFocus.mockReturnValue(true);
    button()!.focus();
    await user.tab();
    await gone();
    hasFocus.mockRestore();
  });
});
