import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { dropIntro, introStore } from '~/state/intro';
import { SkipIntroButton } from './SkipIntroButton';

describe('SkipIntroButton', () => {
  beforeEach(() => {
    introStore.setState(introStore.getInitialState());
  });

  it('ends the intro and goes away', async () => {
    render(<SkipIntroButton />);

    await userEvent.click(screen.getByRole('button', { name: 'Skip intro' }));

    expect(introStore.getState().phase).toBe('done');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('isn’t there without an intro', () => {
    dropIntro();

    render(<SkipIntroButton />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('is displayed and put away by the intro’s CSS', () => {
    render(<SkipIntroButton />);

    const button = screen.getByRole('button');
    expect(button.closest('.intro-only')).not.toBeNull();
    expect(button.closest('.intro-skip')).not.toBeNull();
  });
});
