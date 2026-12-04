import { Activity, StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PREVIEW_PAUSE_ID, SKIP_INTRO_ATTRIBUTE } from '~/constants';
import { useIntroPhase } from './useIntroPhase';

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
  const { phase, lightsOut, skip } = useIntroPhase();
  return (
    <>
      <p>{`${phase} ${lightsOut ? 'out' : 'on'}`}</p>
      <button onClick={skip} {...{ [SKIP_INTRO_ATTRIBUTE]: true }}>
        Skip
      </button>
      <button id={PREVIEW_PAUSE_ID}>Pause</button>
    </>
  );
};

const page = (hidden = false) => (
  <Activity mode={hidden ? 'hidden' : 'visible'}>
    <Intro />
  </Activity>
);

const attribute = () => document.documentElement.dataset.intro;
const shows = (text: string) => expect(screen.getByText(text)).toBeInTheDocument();
/* Lets the animation promises, the effects' microtask and the attribute observer run */
const settle = (change: () => void = () => undefined) =>
  act(async () => {
    change();
    await new Promise(resolve => setTimeout(resolve, 0));
  });

describe('useIntroPhase', () => {
  beforeEach(() => {
    lights = fakeAnimation('intro-lights-out');
    exit = fakeAnimation('intro-gantry-out');
    document.getAnimations = () => [lights, exit] as unknown as Animation[];
    document.documentElement.dataset.intro = 'play';
  });

  afterEach(() => {
    delete document.documentElement.dataset.intro;
    Reflect.deleteProperty(document, 'getAnimations');
    document.body.innerHTML = '';
  });

  it('is none without an intro', async () => {
    delete document.documentElement.dataset.intro;

    render(<Intro />);
    await settle();

    shows('none on');
  });

  it('is none on the server and while hydrating, then follows the attribute', async () => {
    const container = document.body.appendChild(document.createElement('div'));
    container.innerHTML = renderToString(<Intro />);
    expect(container).toHaveTextContent('none on');

    render(<Intro />, { container, hydrate: true });
    await settle();

    shows('play on');
  });

  it('reports lights out, then is done when the gantry has left', async () => {
    render(<Intro />);
    await settle();
    shows('play on');

    await settle(lights.finish);
    shows('play out');

    await settle(exit.finish);
    shows('done out');
    expect(attribute()).toBe('done');
  });

  it('catches up when both animations had finished before it mounted', async () => {
    lights.finish();
    exit.finish();

    render(<Intro />);
    await settle();

    expect(attribute()).toBe('done');
    shows('done out');
  });

  it('counts a cancelled animation as finished', async () => {
    render(<Intro />);

    await settle(lights.cancel);

    shows('play out');
  });

  it('keeps playing through React’s development double-run of effects', async () => {
    render(
      <StrictMode>
        <Intro />
      </StrictMode>
    );
    await settle();

    expect(attribute()).toBe('play');
  });

  it('ends on skip and hands the skip button’s focus to the pause button', async () => {
    render(<Intro />);

    await userEvent.click(screen.getByRole('button', { name: 'Skip' }));

    expect(attribute()).toBe('done');
    expect(screen.getByRole('button', { name: 'Pause' })).toHaveFocus();
  });

  it('ends on Escape, leaving focus held elsewhere alone', async () => {
    render(<Intro />);

    await userEvent.keyboard('{Escape}');

    expect(attribute()).toBe('done');
    expect(document.body).toHaveFocus();
  });

  it('ends when its page is hidden, and is forgotten when it is shown again', async () => {
    const view = render(page());

    await settle(() => view.rerender(page(true)));
    expect(attribute()).toBe('done');

    await settle(() => view.rerender(page()));
    expect(attribute()).toBeUndefined();
    shows('none on');
  });
});
