import { Activity } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { KeyboardShortcuts } from './KeyboardShortcuts';

const renderShortcuts = () =>
  render(
    <>
      <p>Outside</p>
      <KeyboardShortcuts />
    </>
  );

const trigger = () => screen.getByRole('button', { name: 'Keyboard shortcuts' });

describe('KeyboardShortcuts', () => {
  it('opens the list under the button and closes it on a second click', async () => {
    renderShortcuts();
    const user = userEvent.setup();
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Play / pause')).not.toBeInTheDocument();

    await user.click(trigger());
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Play / pause')).toBeInTheDocument();

    await user.click(trigger());
    expect(screen.queryByText('Play / pause')).not.toBeInTheDocument();
  });

  it('points aria-controls at the list only while it is open', async () => {
    renderShortcuts();
    const user = userEvent.setup();
    expect(trigger()).not.toHaveAttribute('aria-controls');

    await user.click(trigger());
    const id = trigger().getAttribute('aria-controls');
    expect(id).toBeTruthy();
    expect(document.getElementById(id as string)).toBeInTheDocument();

    await user.click(trigger());
    expect(trigger()).not.toHaveAttribute('aria-controls');
  });

  it('closes on a click outside and on Escape, but not on a click inside', async () => {
    renderShortcuts();
    const user = userEvent.setup();

    await user.click(trigger());
    await user.click(screen.getByText('Play / pause'));
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByText('Outside'));
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');

    await user.click(trigger());
    await user.keyboard('{Escape}');
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('is closed again after its page was hidden and shown', async () => {
    const page = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <KeyboardShortcuts />
      </Activity>
    );
    const view = render(page('visible'));
    await userEvent.click(trigger());
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');

    view.rerender(page('hidden'));
    view.rerender(page('visible'));

    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });
});
