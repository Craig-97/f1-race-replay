import { render } from '@testing-library/react';
import { StintStrip } from './StintStrip';

const stints = [
  { compound: 'soft' as const, firstLap: 1, lastLap: 10, tyreAgeAtStart: 0 },
  { compound: 'hard' as const, firstLap: 11, lastLap: null, tyreAgeAtStart: 2 }
];

describe('StintStrip', () => {
  it('is decorative: hidden from screen readers', () => {
    const { container } = render(
      <StintStrip stints={stints} lapNow={14} totalLaps={50} animate={false} />
    );
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('draws nothing beyond the current lap, leaving the rest as the empty track', () => {
    const { container } = render(
      <StintStrip stints={stints} lapNow={14} totalLaps={50} animate={false} />
    );
    const overlays = [...container.querySelectorAll<HTMLElement>('span.absolute.flex')];
    // Stint 1: laps 1-10 of 50 from 0%; stint 2: laps 11-14 from 20%
    expect(overlays.map(el => [el.style.left, el.style.width])).toEqual([
      ['0%', '20%'],
      ['20%', '8%']
    ]);
    const end = overlays.at(-1)!;
    expect(parseFloat(end.style.left) + parseFloat(end.style.width)).toBeLessThan(100);
  });

  it('shows only the starting stint on the grid', () => {
    const { container } = render(
      <StintStrip stints={[stints[0]]} lapNow={1} totalLaps={50} animate={false} />
    );
    expect(container.querySelectorAll('span.absolute.flex')).toHaveLength(1);
  });
});
