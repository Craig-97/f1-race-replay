import { render, screen } from '@testing-library/react';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStoreProvider } from '~/state/replay';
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
