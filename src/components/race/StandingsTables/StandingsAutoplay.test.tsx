import { act, fireEvent, render, screen } from '@testing-library/react';
import { StandingsTables } from './StandingsTables';
import { sampleStandings } from '~/test/standings';

const motionState = vi.hoisted(() => ({ see: (): void => undefined }));

vi.mock('motion/react', async importOriginal => ({
  ...(await importOriginal<object>()),
  useReducedMotion: () => false,
  inView: (_: Element, onSeen: () => void) => {
    motionState.see = onSeen;
    // As the real one: a stopped watch never reports
    return () => {
      motionState.see = () => undefined;
    };
  }
}));

const renderTables = (standings = sampleStandings) =>
  render(<StandingsTables standings={standings} raceName="São Paulo Grand Prix" />);

const radio = (name: string) => screen.getByRole('radio', { name });
const see = () => act(() => motionState.see());
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('StandingsTables while the autoplay waits', () => {
  beforeEach(() => {
    motionState.see = () => undefined;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps waiting through the Drivers / Constructors switch, then plays the one shown', () => {
    renderTables();
    fireEvent.click(radio('Constructors'));
    expect(radio('Before')).toBeChecked();
    see();
    // Switching back and forth with the play already on its way doesn't drop it either
    fireEvent.click(radio('Drivers'));
    fireEvent.click(radio('Constructors'));
    wait(400);
    expect(radio('After')).toBeChecked();
    expect(radio('Constructors')).toBeChecked();
  });

  it('lets a choice of Before / After made first stand', () => {
    renderTables();
    fireEvent.click(radio('After'));
    fireEvent.click(radio('Before'));
    see();
    wait(5000);
    expect(radio('Before')).toBeChecked();
  });

  it('ends where the last press of a spammed toggle left it', () => {
    renderTables();
    for (let press = 0; press < 15; press++) {
      fireEvent.click(radio(press % 2 === 0 ? 'After' : 'Before'));
      wait(20);
    }
    wait(5000);
    expect(radio('After')).toBeChecked();
    expect(
      screen.getByRole('table', { name: 'Drivers’ championship after the São Paulo Grand Prix' })
    ).toBeInTheDocument();
  });

  it('keeps the two switches as separate radio groups, also across two copies', () => {
    renderTables();
    renderTables();
    const names = screen.getAllByRole('radio').map(input => input.getAttribute('name'));
    expect(new Set(names).size).toBe(4);
    const ids = [...document.querySelectorAll('[id]')].map(element => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  // Decision 15: no tag and nothing muted for a driver who isn't in the race classification
  it('shows a driver who did not race like any other', () => {
    renderTables();
    const parts = (name: RegExp) =>
      [...screen.getByRole('rowheader', { name }).querySelectorAll('*')].map(element =>
        element.getAttribute('class')
      );
    expect(parts(/^SAR/)).toEqual(parts(/^VER/));
    expect(screen.queryByText(/not in the race|didn.t race/i)).not.toBeInTheDocument();
  });
});
