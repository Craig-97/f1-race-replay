import { render } from '@testing-library/react';
import { SectorTime } from './SectorTime';

const text = (element: React.ReactElement) => render(element).container.firstElementChild!;

describe('SectorTime', () => {
  it('shows a plain sector, or "–" with none', () => {
    expect(text(<SectorTime seconds={18.085} mark={null} />)).toHaveTextContent(/^18\.085$/);
    expect(text(<SectorTime seconds={null} mark={null} />)).toHaveTextContent(/^–$/);
  });

  it('marks the fastest purple and a personal best green, and says so', () => {
    const fastest = text(<SectorTime seconds={18.085} mark="fastest" />);
    expect(fastest).toHaveClass('text-fastest');
    expect(fastest).toHaveTextContent('18.085 Fastest sector');

    const personal = text(<SectorTime seconds={18.085} mark="personal" />);
    expect(personal).toHaveClass('text-personal-best');
    expect(personal).toHaveTextContent('18.085 Personal best');
  });

  it('formats a lap time and names a fastest lap', () => {
    expect(text(<SectorTime seconds={86.725} mark="fastest" kind="lap" />)).toHaveTextContent(
      '1:26.725 Fastest lap'
    );
  });
});
