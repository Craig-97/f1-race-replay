import { renderToString } from 'react-dom/server';
import { act, render, screen } from '@testing-library/react';
import { dropIntro, endIntro, introStore } from '~/state/intro';
import { IntroScope } from './IntroScope';

const scope = () => (
  <IntroScope>
    <p>Hero</p>
  </IntroScope>
);
const marked = () => screen.getByText('Hero').parentElement;

describe('IntroScope', () => {
  beforeEach(() => {
    introStore.setState(introStore.getInitialState());
  });

  it('puts the playing intro in the server’s HTML, so CSS starts it at first paint', () => {
    expect(renderToString(scope())).toContain('data-intro="play"');
  });

  it('follows the intro to its end, then marks nothing when there is none', () => {
    render(scope());
    expect(marked()).toHaveAttribute('data-intro', 'play');

    act(endIntro);
    expect(marked()).toHaveAttribute('data-intro', 'done');

    act(() => void dropIntro());
    expect(marked()).not.toHaveAttribute('data-intro');
  });
});
