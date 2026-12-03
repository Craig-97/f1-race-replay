import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getSoundSnapshot, setSoundMuted } from '~/lib/preferences';
import { SoundToggle } from './SoundToggle';

describe('SoundToggle', () => {
  beforeEach(() => {
    localStorage.clear();
    setSoundMuted(false);
  });

  it('starts with sound on, named and described for screen readers', () => {
    render(<SoundToggle />);
    const button = screen.getByRole('button', { name: 'Mute sound' });

    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).toHaveAccessibleDescription('Start sounds play at 1× and 2×.');
    expect(button).toHaveAttribute('title', 'Mute sound');
  });

  it('toggles with Enter and Space, keeps its name, and saves the setting', async () => {
    const user = userEvent.setup();
    render(<SoundToggle />);
    const button = screen.getByRole('button', { name: 'Mute sound' });

    button.focus();
    await user.keyboard('{Enter}');
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveAttribute('title', 'Unmute sound');
    expect(localStorage.getItem('f1-replay.sound.v1')).toBe('off');

    await user.keyboard(' ');
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(getSoundSnapshot()).toBe('on');
  });

  it('opens muted when it was saved muted', () => {
    setSoundMuted(true);
    render(<SoundToggle />);

    expect(screen.getByRole('button', { name: 'Mute sound' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });
});
