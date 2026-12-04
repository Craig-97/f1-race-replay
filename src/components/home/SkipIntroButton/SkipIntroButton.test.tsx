import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SkipIntroButton } from './SkipIntroButton';

describe('SkipIntroButton', () => {
  afterEach(() => {
    delete document.documentElement.dataset.intro;
  });

  it('ends the intro and goes away', async () => {
    document.documentElement.dataset.intro = 'play';
    render(<SkipIntroButton />);

    await userEvent.click(screen.getByRole('button', { name: 'Skip intro' }));

    expect(document.documentElement.dataset.intro).toBe('done');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('is only displayed by the intro’s CSS', () => {
    render(<SkipIntroButton />);

    expect(screen.getByRole('button').closest('.intro-only')).not.toBeNull();
  });
});
