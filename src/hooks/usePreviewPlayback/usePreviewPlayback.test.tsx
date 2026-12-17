import { Activity, useEffect } from 'react';
import { renderToString } from 'react-dom/server';
import { act, render, screen } from '@testing-library/react';
import { decodeTimeline, openingLapExcerpt, towerAt } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { useReplayClock } from '../useReplayClock';
import { usePreviewPlayback } from './usePreviewPlayback';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

/* 35 s long, lights out at 3 s */
const timeline = decodeTimeline(openingLapExcerpt(sampleTimeline));

interface Fade {
  opacity: number;
  finish: () => void;
  cancelled: boolean;
}

const motionState = vi.hoisted(() => ({
  reduce: false,
  see: (): void => undefined,
  leave: (): void => undefined,
  watched: [] as object[],
  fades: [] as Fade[]
}));

vi.mock('motion/react', async importOriginal => ({
  ...(await importOriginal<object>()),
  useReducedMotion: () => motionState.reduce,
  inView: (...[, onEnter, options]: [Element, () => () => void, object]) => {
    motionState.watched.push(options);
    motionState.see = () => {
      motionState.leave = onEnter();
    };
    return () => undefined;
  },
  animate: (element: HTMLElement, { opacity }: { opacity: number }) => {
    let finish: () => void = () => undefined;
    const finished = new Promise<void>(resolve => {
      finish = () => {
        element.style.opacity = String(opacity);
        resolve();
      };
    });
    const fade = { opacity, finish, cancelled: false };
    motionState.fades.push(fade);
    return Object.assign(finished, { cancel: () => (fade.cancelled = true) });
  }
}));

let store: ReplayStore;

const NO_INTRO = { playing: false, lightsOut: false };

interface PreviewProps {
  paused: boolean | null;
  intro?: { playing: boolean; lightsOut: boolean };
}

const Preview = ({ paused, intro = NO_INTRO }: PreviewProps) => {
  const api = useReplayStoreApi();
  useEffect(() => {
    store = api;
  }, [api]);
  useReplayClock();
  const { stageRef, paused: shown } = usePreviewPlayback({ paused, intro });
  return (
    <div ref={stageRef} data-testid="stage">
      {shown ? 'paused' : 'not paused'}
    </div>
  );
};

const tree = ({
  paused = null,
  hidden = false,
  intro
}: {
  paused?: boolean | null;
  hidden?: boolean;
  intro?: PreviewProps['intro'];
}) => (
  <ReplayStoreProvider timeline={timeline}>
    <Activity mode={hidden ? 'hidden' : 'visible'}>
      <Preview paused={paused} intro={intro} />
    </Activity>
  </ReplayStoreProvider>
);

const mount = (paused: boolean | null = null) => {
  let choice = paused;
  const view = render(tree({ paused }));
  return {
    setPaused: (next: boolean | null) => {
      choice = next;
      view.rerender(tree({ paused: choice }));
    },
    hide: () => view.rerender(tree({ paused: choice, hidden: true })),
    show: () => view.rerender(tree({ paused: choice }))
  };
};

const see = () => act(() => motionState.see());
const leave = () => act(() => motionState.leave());
// In short steps, so React renders between frames as it does in a browser
const advance = async (ms: number) => {
  for (let passed = 0; passed < ms; passed += 100) {
    await act(() => vi.advanceTimersByTimeAsync(Math.min(100, ms - passed)));
  }
};
const finishFade = () => act(async () => motionState.fades.at(-1)!.finish());
const time = () => store.getState().clock.get();
const playing = () => store.getState().playing;

const setTabHidden = (hidden: boolean) => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
};

describe('usePreviewPlayback', () => {
  beforeEach(() => {
    motionState.reduce = false;
    motionState.watched = [];
    motionState.fades = [];
    vi.useFakeTimers({
      toFake: [
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
        'setTimeout',
        'clearTimeout'
      ]
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('waits until 20% of it is in view, then plays at 5×', async () => {
    mount();

    await advance(1000);
    expect(motionState.watched).toContainEqual({ amount: 0.2 });
    expect(time()).toBe(0);

    see();
    await advance(1000);

    expect(playing()).toBe(true);
    expect(store.getState().speed).toBe(5);
    expect(time()).toBeCloseTo(5, 0);
  });

  it('pauses out of view and carries on from there', async () => {
    mount();
    see();
    await advance(1000);

    leave();
    const left = time();
    await advance(3000);
    expect(playing()).toBe(false);
    expect(time()).toBe(left);

    see();
    await advance(1000);
    expect(time()).toBeCloseTo(left + 5, 0);
  });

  it('pauses in a hidden tab and resumes when it is shown', async () => {
    mount();
    see();
    await advance(1000);

    setTabHidden(true);
    const left = time();
    await advance(3000);
    expect(time()).toBe(left);

    setTabHidden(false);
    await advance(1000);
    expect(time()).toBeCloseTo(left + 5, 0);
  });

  it('holds the visitor’s pause through scrolling, tab switches and a hidden route', async () => {
    const preview = mount();
    see();
    await advance(1000);

    preview.setPaused(true);
    const left = time();
    leave();
    see();
    setTabHidden(true);
    setTabHidden(false);
    await advance(2000);
    expect(playing()).toBe(false);
    expect(time()).toBe(left);

    preview.hide();
    preview.show();
    see();
    await advance(2000);
    expect(time()).toBe(left);

    preview.setPaused(false);
    await advance(1000);
    expect(time()).toBeCloseTo(left + 5, 0);
  });

  it('stops while the route is hidden and resumes where it was, once watched again', async () => {
    const preview = mount();
    see();
    await advance(1000);

    preview.hide();
    const left = time();
    await advance(3000);
    expect(time()).toBe(left);

    // Shown again but not yet reported on screen
    preview.show();
    await advance(1000);
    expect(time()).toBe(left);

    see();
    await advance(1000);
    expect(time()).toBeCloseTo(left + 5, 0);
  });

  it('waits on the grid for the intro’s lights, then starts from lights out', async () => {
    const view = render(tree({ intro: { playing: true, lightsOut: false } }));
    see();
    await advance(1500);

    expect(playing()).toBe(false);
    expect(time()).toBe(0);

    view.rerender(tree({ intro: { playing: true, lightsOut: true } }));
    expect(time()).toBeCloseTo(timeline.lightsOut, 0);
    await advance(1000);
    expect(time()).toBeCloseTo(timeline.lightsOut + 5, 0);

    // The gantry leaving afterwards doesn't send the cars back
    view.rerender(tree({ intro: { playing: false, lightsOut: true } }));
    expect(time()).toBeCloseTo(timeline.lightsOut + 5, 0);
  });

  it('starts from lights out when the intro is skipped', async () => {
    const view = render(tree({ intro: { playing: true, lightsOut: false } }));
    see();

    view.rerender(tree({ intro: { playing: false, lightsOut: false } }));

    expect(time()).toBe(timeline.lightsOut);
    await advance(1000);
    expect(time()).toBeCloseTo(timeline.lightsOut + 5, 0);
  });

  it('starts from the top of the excerpt on a page whose intro is already over', async () => {
    render(tree({ intro: { playing: false, lightsOut: false } }));
    see();

    expect(time()).toBe(0);
    await advance(1000);
    expect(time()).toBeCloseTo(5, 0);
  });

  it('loops: fades out, returns to the grid, fades in, holds 1 s and plays, never ending', async () => {
    mount();
    const ended: boolean[] = [];
    store.subscribe(s => ended.push(s.ended));
    see();

    await advance(7000);

    expect(motionState.fades.map(fade => fade.opacity)).toEqual([0]);
    expect(playing()).toBe(false);
    expect(time()).toBeGreaterThanOrEqual(34);
    expect(time()).toBeLessThan(35);

    await finishFade();
    expect(time()).toBe(0);
    expect(store.getState().jumped).toBe(true);
    expect(store.getState().tower).toEqual(towerAt(timeline, 0));
    expect(motionState.fades.map(fade => fade.opacity)).toEqual([0, 1]);

    await finishFade();
    await advance(900);
    expect(time()).toBe(0);
    await advance(600);
    expect(playing()).toBe(true);
    expect(time()).toBeGreaterThan(0);

    await advance(7000);
    expect(motionState.fades).toHaveLength(3);
    expect(ended).not.toContain(true);
  });

  it('stays paused on the grid when paused during the loop', async () => {
    const preview = mount();
    see();
    await advance(7000);

    preview.setPaused(true);
    await finishFade();
    await finishFade();
    await advance(3000);

    expect(playing()).toBe(false);
    expect(time()).toBe(0);
  });

  it('comes back opaque on the grid when the route is hidden mid-fade', async () => {
    const preview = mount();
    see();
    await advance(7000);
    screen.getByTestId('stage').style.opacity = '0.4';

    preview.hide();
    expect(motionState.fades[0].cancelled).toBe(true);
    preview.show();

    expect(screen.getByTestId('stage').style.opacity).toBe('');
    expect(time()).toBe(0);
    see();
    await advance(1000);
    expect(time()).toBeCloseTo(5, 0);
    expect(motionState.fades).toHaveLength(1);
  });

  it('opens paused on a still frame 20 s after lights out with reduced motion', async () => {
    motionState.reduce = true;
    const preview = mount();
    see();
    await advance(2000);

    expect(screen.getByTestId('stage')).toHaveTextContent(/^paused$/);
    expect(playing()).toBe(false);
    expect(time()).toBe(23);
    expect(store.getState().tower).toEqual(towerAt(timeline, 23));

    // Showing a hidden page again doesn't jump back to the still frame
    preview.setPaused(false);
    await advance(1000);
    preview.hide();
    preview.show();
    expect(time()).toBeCloseTo(28, 0);
  });

  it('hydrates server HTML as not paused with reduced motion, then pauses', async () => {
    motionState.reduce = true;
    const mismatch = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const container = document.body.appendChild(document.createElement('div'));
    container.innerHTML = renderToString(tree({}));
    expect(container).toHaveTextContent(/^not paused$/);

    render(tree({}), { container, hydrate: true });
    await act(async () => undefined);

    expect(screen.getByTestId('stage')).toHaveTextContent(/^paused$/);
    expect(mismatch).not.toHaveBeenCalled();
    container.remove();
  });

  it('plays when asked to with reduced motion', async () => {
    motionState.reduce = true;
    const preview = mount();
    see();

    preview.setPaused(false);
    await advance(1000);

    expect(time()).toBeCloseTo(28, 0);
  });
});
