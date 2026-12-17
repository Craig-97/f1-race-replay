import { renderToString } from 'react-dom/server';
import { act, render } from '@testing-library/react';
import { m, motionValue } from 'motion/react';
import { CircuitOutline } from './CircuitOutline';
import { squareOutline } from '~/test/races';

const motionState = vi.hoisted(() => ({ reduce: false }));
vi.mock('motion/react', async importOriginal => ({
  ...(await importOriginal<object>()),
  useReducedMotion: () => motionState.reduce
}));

/* Every `<use>` points at a `<path>` defined in its own svg */
const usesResolve = (svg: Element) =>
  [...svg.querySelectorAll('use')].every(use => {
    const id = use.getAttribute('href')!.slice(1);
    return svg.querySelector('defs > path')?.id === id;
  });

describe('CircuitOutline edges', () => {
  afterEach(() => {
    motionState.reduce = false;
  });

  it('draws only the bed and the line without a hover tint, and no dot', () => {
    for (const props of [
      { tint: 'always' as const, teamColour: '#FF8000' },
      { tint: 'hover' as const }
    ]) {
      const { container, unmount } = render(<CircuitOutline outline={squareOutline} {...props} />);
      const svg = container.querySelector('svg')!;

      expect(svg.querySelectorAll('path')).toHaveLength(1);
      expect(svg.querySelectorAll('use')).toHaveLength(2);
      expect(svg.querySelector('g')).toBeNull();
      expect(usesResolve(svg)).toBe(true);
      unmount();
    }
  });

  it('strokes the line in the team colour for `always`, the bed staying neutral', () => {
    const { container } = render(
      <CircuitOutline outline={squareOutline} tint="always" teamColour="#FF8000" />
    );
    const [bed, line] = container.querySelectorAll('use');

    expect(line.getAttribute('stroke')).toBe('#FF8000');
    expect(bed.getAttribute('stroke')).toBe('rgb(255 255 255 / 0.07)');
  });

  it('keeps the stroke look on the defined path, the strokes on each use', () => {
    const { container } = render(
      <CircuitOutline outline={squareOutline} tint="hover" teamColour="#3671C6" />
    );
    const path = container.querySelector('defs > path')!;

    expect(path.getAttribute('fill')).toBe('none');
    expect(path.getAttribute('vector-effect')).toBe('non-scaling-stroke');
    expect(path.getAttribute('stroke-linecap')).toBe('round');
    expect(path.getAttribute('stroke')).toBeNull();
    expect(path.getAttribute('stroke-dasharray')).toBeNull();
    expect(
      [...container.querySelectorAll('use')].map(use => use.getAttribute('stroke-width'))
    ).toEqual(['7', '2', '2.5']);
  });

  it('gives the same layout drawn twice in server HTML two ids, each use pointing at its own', () => {
    // `/` draws the latest race as the hero and as its card; 2020 ran Austria and Silverstone twice
    const html = renderToString(
      <>
        <CircuitOutline outline={squareOutline} tint="always" teamColour="#FF8000" />
        <CircuitOutline outline={squareOutline} tint="hover" teamColour="#FF8000" />
        <CircuitOutline outline={squareOutline} transitionName="circuit-3" />
      </>
    );
    const host = document.createElement('div');
    host.innerHTML = html;
    const ids = [...host.querySelectorAll('defs > path')].map(path => path.id);

    expect(new Set(ids).size).toBe(3);
    expect([...host.querySelectorAll('svg')].every(usesResolve)).toBe(true);
    expect(html.split(squareOutline.path)).toHaveLength(4);
    expect(html).not.toContain('offset-path');
  });

  it('draws the line through its use from 0 to 1, the tick fading in as it closes', async () => {
    const progress = motionValue(0);
    const { container } = render(
      <CircuitOutline
        outline={squareOutline}
        progress={progress}
        tint="hover"
        teamColour="#3671C6"
      />
    );
    const [, line, tint] = container.querySelectorAll('use');
    const tick = container.querySelector('line')!;

    expect(line.getAttribute('stroke-dasharray')).toBe('0 1');
    expect(tint.getAttribute('stroke-dasharray')).toBe('0 1');
    expect(Number(tick.style.opacity)).toBe(0);

    // Motion writes the attributes on its next frame
    act(() => progress.set(0.9));
    await vi.waitFor(() => expect(line.getAttribute('stroke-dasharray')).toBe('0.9 1'));
    expect(Number(tick.style.opacity)).toBeCloseTo(1 / 3);

    act(() => progress.set(1));
    await vi.waitFor(() => expect(line.getAttribute('stroke-dasharray')).toBe('1 1'));
    expect(tint.getAttribute('stroke-dasharray')).toBe('1 1');
    expect(Number(tick.style.opacity)).toBe(1);
  });

  it('is drawn at once with reduced motion, its dot never showing', async () => {
    motionState.reduce = true;
    // A card hovered: its variant passes down to the tint and the dot
    const { container } = render(
      <m.div initial="rest" animate="active">
        <CircuitOutline outline={squareOutline} tint="hover" teamColour="#3671C6" />
      </m.div>
    );
    const [, line, tint] = container.querySelectorAll('use');
    const dot = container.querySelector<SVGGElement>('svg g')!;

    await vi.waitFor(() => expect(line.getAttribute('stroke-dasharray')).toBe('1 1'));
    expect(container.querySelector('line')!.style.opacity).toBe('1');
    await vi.waitFor(() => expect(tint.style.opacity).toBe('1'));
    expect(dot.style.opacity).toBe('0');
  });
});
