import { renderToString } from 'react-dom/server';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { openingLapExcerpt } from '~/lib/replay';
import { useIntroStore } from '~/state/intro';
import { LiveRaceHero } from './LiveRaceHero';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';
import { withQueryClient } from '~/test/queryClient';
import { makeRace } from '~/test/races';

const hero = (race = makeRace({ name: 'São Paulo Grand Prix' })) => (
  <LiveRaceHero race={race} excerpt={openingLapExcerpt(sampleTimeline)} />
);

const serverHtml = () => {
  const Wrapper = withQueryClient();
  const container = document.createElement('div');
  container.innerHTML = renderToString(<Wrapper>{hero()}</Wrapper>);
  return container;
};

describe('LiveRaceHero', () => {
  // Focusing "Watch full replay" prefetches the race's timeline
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => Response.json(sampleTimeline));
    vi.stubGlobal('fetch', fetchMock);
    useIntroStore.setState(useIntroStore.getInitialState());
    // jsdom runs no CSS: an intro whose animations are still going
    document.getAnimations = () =>
      ['intro-lights-out', 'intro-gantry-out'].map(
        animationName =>
          ({ animationName, finished: new Promise(() => undefined) }) as unknown as Animation
      );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'getAnimations');
  });

  // AC16: during the intro
  it('tabs from Skip intro to the replay link to the pause button', async () => {
    const user = userEvent.setup();
    render(hero(), { wrapper: withQueryClient() });

    await user.tab();
    expect(screen.getByRole('button', { name: 'Skip intro' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('link', { name: 'Watch full replay' })).toHaveFocus();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/replays/9839');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Pause preview' })).toHaveFocus();
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it('ends the intro from the keyboard, moving focus to the pause button', async () => {
    const user = userEvent.setup();
    render(hero(), { wrapper: withQueryClient() });

    await user.tab();
    await user.keyboard('{Enter}');

    expect(screen.queryByRole('button', { name: 'Skip intro' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pause preview' })).toHaveFocus();
  });

  // AC18: nothing on the headline's way up the tree hides it in the server's HTML
  it('sends the headline in the server’s HTML, never hidden inline', () => {
    const container = serverHtml();

    let node: HTMLElement | null = container.querySelector('h1');
    expect(node).toHaveTextContent('Rewatch every Grand Prix');
    while (node) {
      expect(node.getAttribute('style') ?? '').not.toMatch(/opacity|visibility|display/);
      node = node.parentElement;
    }
    expect(container.querySelector('.intro-headline h1')).not.toBeNull();
  });

  it('names the race in the eyebrow and copy, and keeps the gantry from screen readers', () => {
    const container = serverHtml();

    expect(container).toHaveTextContent('Latest race · São Paulo Grand Prix');
    expect(container).toHaveTextContent('Here’s the start of the São Paulo Grand Prix.');
    expect(
      container.querySelector('.intro-gantry')?.closest('[aria-hidden="true"]')
    ).not.toBeNull();
    expect(container.querySelector('[aria-live]')).toBeNull();
  });

  it('draws the streak in the winner’s team colour', () => {
    const streak = serverHtml().querySelector<HTMLElement>('.intro-streak');

    expect(streak?.style.backgroundColor).toBe('rgb(71, 129, 215)');
  });
});
