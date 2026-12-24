import Link from 'next/link';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { ReplayStage } from './ReplayStage';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const timeline = decodeTimeline(sampleTimeline);

const renderStage = () => {
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  render(
    <ReplayStoreProvider timeline={timeline}>
      <Capture />
      <ReplayStage
        header={<Link href="/races/2025/test">Test Grand Prix</Link>}
        raceName="Test GP"
      />
    </ReplayStoreProvider>
  );
  return store!;
};

/* What a focused element is called, for reading the Tab order */
const nameOf = (element: Element | null) => {
  if (!element) return null;
  if (element instanceof HTMLInputElement && element.type === 'radio') {
    return `radio ${element.labels?.[0]?.textContent}`;
  }
  const label = element.getAttribute('aria-label') ?? element.textContent ?? '';
  return label.includes('Keyboard shortcuts') ? 'Keyboard shortcuts' : label.slice(0, 11);
};

describe('ReplayStage keyboard', () => {
  it('Tabs through back link, shortcuts, race feed, mute, play, speed, scrubber, moments, shortcuts (phones), gap toggle, then the rows', async () => {
    renderStage();
    const user = userEvent.setup();
    const order: (string | null | undefined)[] = [];

    for (let step = 0; step < 15; step += 1) {
      await user.tab();
      order.push(nameOf(document.activeElement));
    }

    expect(order).toEqual([
      'Test Grand ',
      'Keyboard shortcuts',
      'Race feed',
      'Mute sound',
      'Play',
      'radio 1×',
      'Timeline',
      'Previous mo',
      'Next moment',
      'Keyboard shortcuts',
      'radio Interval',
      '1Surname 1D',
      '2Surname 2D',
      '3Surname 3D',
      '4Surname 4D'
    ]);
  });

  it('never puts the big overlay Play button in the Tab order or the accessibility tree', () => {
    renderStage();

    expect(screen.getAllByRole('button', { name: 'Play' })).toHaveLength(1);
  });

  it('plays from Space on the scrubber, which does not use Space itself', async () => {
    const store = renderStage();
    const user = userEvent.setup();

    screen.getByRole('slider', { name: 'Timeline' }).focus();
    await user.keyboard(' ');

    expect(store.getState().playing).toBe(true);
  });

  it('pins a car with Space on its row, without playing, and seeks with the arrows from it', async () => {
    const store = renderStage();
    const user = userEvent.setup();

    screen.getByRole('button', { name: /Driver 3/ }).focus();
    await user.keyboard(' ');
    expect(store.getState()).toMatchObject({ pinned: 3, playing: false });

    await user.keyboard('{ArrowRight}');
    expect(store.getState().clock.get()).toBe(10);
  });

  it('does not play from Space or Enter on the shortcuts summary or button', async () => {
    const store = renderStage();
    const user = userEvent.setup();

    screen.getByText('Keyboard shortcuts', { selector: 'summary' }).focus();
    await user.keyboard(' {Enter}');
    screen.getByRole('button', { name: 'Keyboard shortcuts' }).focus();
    await user.keyboard(' {Enter}');

    expect(store.getState().playing).toBe(false);
  });

  it('closes the shortcuts list with Escape before it unpins the car', async () => {
    const store = renderStage();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Driver 2/ }));
    const button = screen.getByRole('button', { name: 'Keyboard shortcuts' });
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(store.getState().pinned).toBe(2);

    await user.keyboard('{Escape}');
    expect(store.getState().pinned).toBeNull();
  });

  it('unpins with Escape from anywhere, including the scrubber', async () => {
    const store = renderStage();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Driver 2/ }));
    expect(store.getState().pinned).toBe(2);

    screen.getByRole('slider', { name: 'Timeline' }).focus();
    await user.keyboard('{Escape}');

    expect(store.getState().pinned).toBeNull();
  });

  it('keeps the Play label in step with a burst of Space presses and a held key', async () => {
    const store = renderStage();
    const user = userEvent.setup();
    screen.getByRole('slider', { name: 'Timeline' }).focus();

    await user.keyboard(' ');
    await user.keyboard(' ');
    await user.keyboard(' ');
    expect(store.getState().playing).toBe(true);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();

    // A held Space repeats keydown; the repeats don't toggle again
    for (let repeat = 0; repeat < 5; repeat += 1) {
      fireEvent.keyDown(screen.getByRole('slider', { name: 'Timeline' }), {
        key: ' ',
        repeat: true
      });
    }
    expect(store.getState().playing).toBe(true);
  });
});
