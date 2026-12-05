import { Activity } from 'react';
import { PathnameContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import { useStore } from 'zustand';
import { act, render, screen } from '@testing-library/react';
import { endIntro, introStore } from '~/state/intro';
import { useIntroTracker } from './useIntroTracker';

const Tracker = () => {
  useIntroTracker();
  return null;
};

const Landing = () => <p>{useStore(introStore, state => state.phase)}</p>;

/* The root layout around `/`, which Next keeps alive in Activity while another page is shown */
const app = (at: string) => (
  <PathnameContext value={at}>
    <Tracker />
    <Activity mode={at === '/' ? 'visible' : 'hidden'}>
      <Landing />
    </Activity>
  </PathnameContext>
);

const phase = () => introStore.getState().phase;

describe('useIntroTracker', () => {
  beforeEach(() => {
    introStore.setState(introStore.getInitialState());
  });

  it('leaves the intro alone on a loaded `/`', () => {
    render(app('/'));

    expect(phase()).toBe('play');
  });

  it('leaves no intro for `/` when another page was loaded first', () => {
    const view = render(app('/races/2025'));

    view.rerender(app('/'));

    expect(screen.getByText('none')).toBeVisible();
  });

  it('never replays an intro left halfway', async () => {
    const view = render(app('/'));

    await act(async () => view.rerender(app('/races/2025')));
    await act(async () => view.rerender(app('/')));

    expect(screen.getByText('none')).toBeVisible();
  });

  it('shows `/` as on any visit after an intro that ran to its end', async () => {
    const view = render(app('/'));
    act(endIntro);
    expect(screen.getByText('done')).toBeVisible();

    await act(async () => view.rerender(app('/races/2025')));
    await act(async () => view.rerender(app('/')));

    expect(screen.getByText('none')).toBeVisible();
  });
});
