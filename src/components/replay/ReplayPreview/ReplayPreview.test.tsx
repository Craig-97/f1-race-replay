import { renderToString } from 'react-dom/server';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { openingLapExcerpt } from '~/lib/replay';
import { ReplayPreview } from './ReplayPreview';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const motionState = vi.hoisted(() => ({ reduce: false }));

vi.mock('motion/react', async importOriginal => ({
  ...(await importOriginal<object>()),
  useReducedMotion: () => motionState.reduce
}));

const excerpt = openingLapExcerpt(sampleTimeline);
const preview = (timeline = excerpt) => (
  <ReplayPreview excerpt={timeline} raceName="Qatar Grand Prix" year={2026} />
);
const NOTE = 'Approximate positions: this race’s tracking data is limited.';

describe('ReplayPreview', () => {
  beforeEach(() => {
    motionState.reduce = false;
  });

  it('renders the grid on the server: every car, the lap, the race clock and the order', () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(preview());

    expect(container.querySelectorAll('[data-driver]')).toHaveLength(4);
    expect(container.querySelector('[data-driver]')?.getAttribute('style')).toContain('translate');
    expect(container).toHaveTextContent('Lap 1 / 3');
    expect(container).toHaveTextContent('Lights out in 0:03');
    expect(container.querySelectorAll('li')).toHaveLength(4);
    expect(container.querySelector('li')?.getAttribute('style') ?? '').not.toContain('opacity:0');
    expect(container.querySelector('button')).toHaveAccessibleName('Pause preview');
  });

  it('says what it is, and names the map and the tower', () => {
    render(preview());

    expect(screen.getByText('Preview of the opening lap of the 2026 Qatar Grand Prix')).toHaveClass(
      'sr-only'
    );
    expect(screen.getByRole('img', { name: /Track map of the Qatar Grand Prix/ })).toBeVisible();
    expect(screen.getByRole('list', { name: 'Top five' })).toBeInTheDocument();
  });

  it('has one tab stop, a pause button worked by Enter and Space', async () => {
    const user = userEvent.setup();
    render(preview());

    await user.tab();
    const button = screen.getByRole('button', { name: 'Pause preview' });
    expect(button).toHaveFocus();
    expect(button).not.toHaveAttribute('aria-pressed');
    await user.keyboard('{Enter}');
    expect(button).toHaveAccessibleName('Play preview');
    await user.keyboard(' ');
    expect(button).toHaveAccessibleName('Pause preview');
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it('offers Play on the still frame with reduced motion', async () => {
    motionState.reduce = true;
    render(preview());

    expect(screen.getByRole('button', { name: 'Play preview' })).toBeInTheDocument();
    // The clock's figures are written on the next frame
    expect(await screen.findByText('0:00:20')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Play preview' }));
    expect(screen.getByRole('button', { name: 'Pause preview' })).toBeInTheDocument();
  });

  it('hydrates the server’s HTML under reduced motion without a mismatch', () => {
    const container = document.body.appendChild(document.createElement('div'));
    container.innerHTML = renderToString(preview());
    motionState.reduce = true;
    const onRecoverableError = vi.fn();
    const onError = vi.spyOn(console, 'error');

    render(preview(), { container, hydrate: true, onRecoverableError });

    expect(screen.getByRole('button', { name: 'Play preview' })).toBeInTheDocument();
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    onError.mockRestore();
    container.remove();
  });

  it('notes approximate positions under the map', () => {
    render(preview({ ...excerpt, positionQuality: 'approximate' }));

    expect(screen.getByText(NOTE)).not.toHaveClass('absolute');
  });

  it('has no note when the tracking data is good', () => {
    render(preview());

    expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
  });
});
