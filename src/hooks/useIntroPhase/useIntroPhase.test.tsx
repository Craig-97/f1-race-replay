import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PREVIEW_PAUSE_ID, SKIP_INTRO_ATTRIBUTE } from '~/constants';
import { useIntroStore } from '~/state/intro';
import { finishIntro, useIntroPhase } from './useIntroPhase';

const motionState = vi.hoisted(() => ({ reduce: false }));

vi.mock('motion/react', async importOriginal => ({
  ...(await importOriginal<object>()),
  useReducedMotion: () => motionState.reduce
}));

const fakeAnimation = (animationName: string) => {
  let finish: () => void = () => undefined;
  let cancel: () => void = () => undefined;
  const finished = new Promise<void>((resolve, reject) => {
    finish = () => resolve();
    cancel = () => reject(new DOMException('cancelled', 'AbortError'));
  });
  return { animationName, finished, finish, cancel };
};

let lights: ReturnType<typeof fakeAnimation>;
let exit: ReturnType<typeof fakeAnimation>;

const Intro = () => {
  const { playing, lightsOut } = useIntroPhase();
  // What the markup says, as `IntroScope` reads it
  const phase = useIntroStore(s => s.phase);
  return (
    <>
      <p>{`${phase} ${playing ? 'playing' : 'still'} ${lightsOut ? 'out' : 'on'}`}</p>
      <button onClick={finishIntro} {...{ [SKIP_INTRO_ATTRIBUTE]: true }}>
        Skip
      </button>
      <button id={PREVIEW_PAUSE_ID}>Pause</button>
    </>
  );
};

const phase = () => useIntroStore.getState().phase;
const shows = (text: string) => expect(screen.getByText(text)).toBeInTheDocument();
/* Lets the animation promises and the effects after them run */
const settle = (change: () => void = () => undefined) =>
  act(async () => {
    change();
    await new Promise(resolve => setTimeout(resolve, 0));
  });

describe('useIntroPhase', () => {
  beforeEach(() => {
    motionState.reduce = false;
    useIntroStore.setState(useIntroStore.getInitialState());
    lights = fakeAnimation('intro-lights-out');
    exit = fakeAnimation('intro-gantry-out');
    document.getAnimations = () => [lights, exit] as unknown as Animation[];
  });

  afterEach(() => {
    Reflect.deleteProperty(document, 'getAnimations');
    document.body.innerHTML = '';
  });

  it('is playing from the first render of a loaded page', async () => {
    render(<Intro />);
    await settle();

    shows('play playing on');
  });

  it('hydrates as playing even when there is no intro any more, then catches up', async () => {
    const container = document.body.appendChild(document.createElement('div'));
    container.innerHTML = renderToString(<Intro />);
    expect(container).toHaveTextContent('play playing on');
    useIntroStore.getState().drop();
    const recovered = vi.fn();

    render(<Intro />, { container, hydrate: true, onRecoverableError: recovered });
    await settle();

    shows('none still on');
    expect(recovered).not.toHaveBeenCalled();
  });

  it('reports lights out, then is done when the gantry has left', async () => {
    render(<Intro />);

    await settle(lights.finish);
    shows('play playing out');

    await settle(exit.finish);
    shows('done still out');
  });

  it('catches up when both animations had finished before it mounted', async () => {
    lights.finish();
    exit.finish();

    render(<Intro />);
    await settle();

    shows('done still out');
  });

  it('counts a cancelled animation as finished', async () => {
    render(<Intro />);

    await settle(lights.cancel);

    shows('play playing out');
  });

  it('keeps playing through React’s development double-run of effects', async () => {
    render(
      <StrictMode>
        <Intro />
      </StrictMode>
    );
    await settle();

    expect(phase()).toBe('play');
  });

  it('never plays with reduced motion, and drops the intro', async () => {
    motionState.reduce = true;

    render(<Intro />);
    await settle();

    shows('none still on');
    expect(phase()).toBe('none');
  });

  it('stays without an intro once there is none', async () => {
    useIntroStore.getState().drop();

    render(<Intro />);
    await userEvent.keyboard('{Escape}');
    await settle(exit.finish);

    shows('none still on');
  });

  it('ends on skip and hands the skip button’s focus to the pause button', async () => {
    render(<Intro />);

    await userEvent.click(screen.getByRole('button', { name: 'Skip' }));

    expect(phase()).toBe('done');
    expect(screen.getByRole('button', { name: 'Pause' })).toHaveFocus();
  });

  it('ends on Escape, leaving focus held elsewhere alone', async () => {
    render(<Intro />);

    await userEvent.keyboard('{Escape}');

    expect(phase()).toBe('done');
    expect(document.body).toHaveFocus();
  });
});
