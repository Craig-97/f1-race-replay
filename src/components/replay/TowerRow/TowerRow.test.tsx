import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useReplayShortcuts } from '~/hooks';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { TimingTower } from '../TimingTower';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const timeline = decodeTimeline(sampleTimeline);

const renderTower = () =>
  render(
    <ReplayStoreProvider timeline={timeline}>
      <TimingTower />
    </ReplayStoreProvider>
  );

const row = (name: RegExp) => screen.getByRole('button', { name });

/* The surname's box measures 100px wide in a 60px column, or fits when `surnameWidth` is small */
const mockWidths = ({
  surnameWidth,
  columnWidth
}: {
  surnameWidth: number;
  columnWidth: number;
}) => {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(surnameWidth);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(columnWidth);
};

describe('TowerRow name', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the surname, and keeps the full name for screen readers', () => {
    renderTower();

    const car3 = row(/Driver 3/);
    expect(car3).toHaveTextContent('Surname 3');
    expect(car3).not.toHaveTextContent('D3');
    // The visible name is hidden from screen readers, which hear the full name once
    expect(car3).toHaveAccessibleName(/^3Driver 3/);
    expect(car3).not.toHaveAccessibleName(/Surname 3/);
    expect(screen.getByText('Driver 3')).toHaveClass('sr-only');
  });

  it('shows the code instead when the surname would not fit', () => {
    mockWidths({ surnameWidth: 100, columnWidth: 60 });
    renderTower();

    expect(row(/Driver 3/)).toHaveTextContent('D3');
    expect(row(/Driver 3/)).not.toHaveTextContent('Surname 3');
    expect(row(/Driver 3/)).toHaveAccessibleName(/Driver 3/);
  });

  it('keeps the surname when it fits exactly', () => {
    mockWidths({ surnameWidth: 60, columnWidth: 60 });
    renderTower();

    expect(row(/Driver 3/)).toHaveTextContent('Surname 3');
  });
});

/* The tower with the page's keyboard shortcuts, as on the replay page */
const renderWithShortcuts = () => {
  let store: ReplayStore | undefined;
  const Shortcuts = () => {
    store = useReplayStoreApi();
    useReplayShortcuts();
    return null;
  };
  render(
    <ReplayStoreProvider timeline={timeline}>
      <TimingTower />
      <Shortcuts />
    </ReplayStoreProvider>
  );
  return store!;
};

/* jsdom never matches :hover; a real pointer resting on the row does */
const mockHover = (hovered: boolean) => {
  const { matches: original } = Element.prototype;
  return vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
    this: Element,
    selector: string
  ) {
    return selector === ':hover' ? hovered : original.call(this, selector);
  });
};

describe('TowerRow focus', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lets go of focus after a pointer click, so Space plays and pauses', async () => {
    const store = renderWithShortcuts();
    const user = userEvent.setup();
    const car3 = row(/Driver 3/);

    await user.click(car3);
    expect(store.getState().pinned).toBe(3);
    expect(car3).not.toHaveFocus();
    expect(store.getState().playing).toBe(false);

    await user.keyboard(' ');
    expect(store.getState().playing).toBe(true);
    expect(store.getState().pinned).toBe(3);

    await user.keyboard(' ');
    expect(store.getState().playing).toBe(false);
  });

  it('keeps focus on the row pinned with Enter or Space, which then presses it', async () => {
    const store = renderWithShortcuts();
    const user = userEvent.setup();
    const car3 = row(/Driver 3/);
    car3.focus();

    await user.keyboard('{Enter}');
    expect(store.getState().pinned).toBe(3);
    expect(car3).toHaveFocus();

    await user.keyboard(' ');
    expect(store.getState().pinned).toBeNull();
    expect(store.getState().playing).toBe(false);
    expect(car3).toHaveFocus();
  });

  it('stays lit while the pointer rests on a clicked row, and goes out when it leaves', async () => {
    const store = renderWithShortcuts();
    const user = userEvent.setup();
    const car3 = row(/Driver 3/);
    mockHover(true);

    await user.click(car3);
    await user.click(car3);
    expect(store.getState().pinned).toBeNull();
    expect(store.getState().highlighted).toBe(3);

    await user.unhover(car3);
    expect(store.getState().highlighted).toBeNull();
  });

  it('goes out when keyboard focus leaves a row the pointer is not on', async () => {
    const store = renderWithShortcuts();
    const car3 = row(/Driver 3/);
    mockHover(false);

    car3.focus();
    expect(store.getState().highlighted).toBe(3);
    car3.blur();
    expect(store.getState().highlighted).toBeNull();
  });
});
