import { renderToString } from 'react-dom/server';
import { act, render, screen } from '@testing-library/react';
import { useIntroStore } from '~/state/intro';
import { IntroScope } from './IntroScope';

const scope = () => (
  <IntroScope>
    <p>Hero</p>
  </IntroScope>
);
const marked = () => screen.getByText('Hero').parentElement;

describe('IntroScope', () => {
  beforeEach(() => {
    useIntroStore.setState(useIntroStore.getInitialState());
  });

  it('puts the playing intro in the server’s HTML, so CSS starts it at first paint', () => {
    expect(renderToString(scope())).toContain('data-intro="play"');
  });

  it('follows the intro to its end, then marks nothing when there is none', () => {
    render(scope());
    expect(marked()).toHaveAttribute('data-intro', 'play');

    act(() => useIntroStore.getState().end());
    expect(marked()).toHaveAttribute('data-intro', 'done');

    act(() => useIntroStore.getState().drop());
    expect(marked()).not.toHaveAttribute('data-intro');
  });
});
