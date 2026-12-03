import { Activity, ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getSoundSnapshot, setSoundMuted } from '~/lib/preferences';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { useReplayShortcuts } from './useReplayShortcuts';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const timeline = decodeTimeline(sampleTimeline);

const Shortcuts = ({ children }: { children?: ReactNode }) => {
  useReplayShortcuts();
  return children;
};

const Capture = ({ onStore }: { onStore: (store: ReplayStore) => void }) => {
  onStore(useReplayStoreApi());
  return null;
};

const renderShortcuts = (mode: 'visible' | 'hidden') => {
  let store: ReplayStore | undefined;
  render(
    <ReplayStoreProvider timeline={timeline}>
      <Capture onStore={captured => (store = captured)} />
      <Activity mode={mode}>
        <Shortcuts />
      </Activity>
      <label>
        Search <input type="text" />
      </label>
      <button type="button">Other</button>
      <label>
        Fast <input type="radio" name="speed" />
      </label>
    </ReplayStoreProvider>
  );
  return store!;
};

describe('useReplayShortcuts', () => {
  beforeEach(() => {
    setSoundMuted(false);
  });

  it('plays and pauses with Space', async () => {
    const store = renderShortcuts('visible');

    await userEvent.keyboard(' ');
    expect(store.getState().playing).toBe(true);
    await userEvent.keyboard(' ');
    expect(store.getState().playing).toBe(false);
  });

  it('seeks 10 s with ← / → and a lap with Shift', async () => {
    const store = renderShortcuts('visible');
    const { clock } = store.getState();

    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    expect(clock.get()).toBe(30);
    await userEvent.keyboard('{ArrowLeft}');
    expect(clock.get()).toBe(20);
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
    expect(clock.get()).toBe(timeline.leaderLaps.find(start => start > 20));
    await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    expect(clock.get()).toBe(timeline.leaderLaps.findLast(start => start < 20 - 1));
  });

  it('steps the speed with , and .', async () => {
    const store = renderShortcuts('visible');

    await userEvent.keyboard('.');
    expect(store.getState().speed).toBe(2);
    await userEvent.keyboard('..');
    expect(store.getState().speed).toBe(10);
    await userEvent.keyboard(',');
    expect(store.getState().speed).toBe(5);
  });

  it('mutes and unmutes with M, but not while typing or with Ctrl', async () => {
    renderShortcuts('visible');
    const user = userEvent.setup();

    await user.keyboard('m');
    expect(getSoundSnapshot()).toBe('off');
    await user.keyboard('M');
    expect(getSoundSnapshot()).toBe('on');

    await user.keyboard('{Control>}m{/Control}');
    expect(getSoundSnapshot()).toBe('on');
    await user.click(screen.getByRole('textbox', { name: 'Search' }));
    await user.keyboard('m');
    expect(getSoundSnapshot()).toBe('on');
  });

  it('ignores keys with Ctrl, Alt or Cmd', async () => {
    const store = renderShortcuts('visible');

    await userEvent.keyboard('{Control>}{ArrowRight}{/Control}{Alt>}.{/Alt}{Meta>} {/Meta}');

    expect(store.getState()).toMatchObject({ playing: false, speed: 1 });
    expect(store.getState().clock.get()).toBe(0);
  });

  it('leaves typing alone, and keys the focused control uses itself', async () => {
    const store = renderShortcuts('visible');
    const user = userEvent.setup();

    await user.click(screen.getByRole('textbox', { name: 'Search' }));
    await user.keyboard(' .{ArrowRight}');
    expect(store.getState()).toMatchObject({ playing: false, speed: 1 });

    screen.getByRole('button', { name: 'Other' }).focus();
    await user.keyboard(' ');
    expect(store.getState().playing).toBe(false);
    await user.keyboard('{ArrowRight}');
    expect(store.getState().clock.get()).toBe(10);

    screen.getByRole('radio', { name: 'Fast' }).focus();
    await user.keyboard('{ArrowLeft}');
    expect(store.getState().clock.get()).toBe(10);
    await user.keyboard('.');
    expect(store.getState().speed).toBe(2);
  });

  it('does nothing from a page Next.js keeps hidden', async () => {
    const store = renderShortcuts('hidden');

    await userEvent.keyboard(' {ArrowRight}.');

    expect(store.getState()).toMatchObject({ playing: false, speed: 1 });
    expect(store.getState().clock.get()).toBe(0);
  });
});
