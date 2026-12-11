import { render, screen } from '@testing-library/react';
import { TowerPosition } from './TowerPosition';

describe('TowerPosition', () => {
  it('shows the position in a box the full height of the row', () => {
    render(<TowerPosition position={22} flash={null} />);

    const box = screen.getByText('22').parentElement!;
    expect(box).toHaveClass('self-stretch', 'tabular-nums', 'place-items-center');
  });

  it('flashes over the whole box, hidden from screen readers', () => {
    const { container } = render(<TowerPosition position={3} flash={{ id: 1, kind: 'gain' }} />);

    const flash = container.querySelector('[aria-hidden="true"]');
    expect(flash).toHaveClass('absolute', 'inset-0', 'bg-gain');
  });
});
