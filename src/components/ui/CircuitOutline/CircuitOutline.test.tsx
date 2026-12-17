import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act, render } from '@testing-library/react';
import { motionValue } from 'motion/react';
import { CircuitOutline } from './CircuitOutline';
import { squareOutline } from '~/test/races';
import { transitions } from '~/test/viewTransitions';

vi.mock('react', async importActual =>
  (await import('~/test/viewTransitions')).withMarkedTransitions(await importActual())
);

/* React calls `onShare` on the side of a pair that is leaving */
const share = (name: string) =>
  act(() => void transitions.get(name)?.onShare?.({ name } as never, ['race-card']));

describe('CircuitOutline', () => {
  beforeEach(() => transitions.clear());

  it('draws a bare svg without a transition name', () => {
    const { container } = render(<CircuitOutline outline={squareOutline} />);

    expect(container.firstElementChild?.tagName).toBe('svg');
    expect(transitions.size).toBe(0);
  });

  it('writes its path once and draws the bed, line and hover tint from it', () => {
    const { container } = render(
      <CircuitOutline outline={squareOutline} teamColour="#3671C6" tint="hover" />
    );
    const paths = container.querySelectorAll('path');
    const uses = [...container.querySelectorAll('use')];

    expect(paths).toHaveLength(1);
    expect(paths[0].parentElement?.tagName).toBe('defs');
    expect(paths[0].getAttribute('d')).toBe(squareOutline.path);
    expect(paths[0].getAttribute('pathLength')).toBe('1');
    expect(uses).toHaveLength(3);
    expect(uses.map(use => use.getAttribute('href'))).toEqual(Array(3).fill(`#${paths[0].id}`));
  });

  it('gives each outline its own path id, so two on a page never clash', () => {
    const { container } = render(
      <>
        <CircuitOutline outline={squareOutline} />
        <CircuitOutline outline={squareOutline} />
      </>
    );
    const [first, second] = container.querySelectorAll('svg');

    expect(first.querySelector('path')!.id).not.toBe(second.querySelector('path')!.id);
    expect(second.querySelector('use')!.getAttribute('href')).toBe(
      `#${second.querySelector('path')!.id}`
    );
  });

  it('draws the line through its use: Motion’s dashes on the use, measured along the path', () => {
    const { container } = render(
      <CircuitOutline outline={squareOutline} progress={motionValue(0.5)} />
    );
    const line = container.querySelectorAll('use')[1];

    expect(line.getAttribute('stroke-dasharray')).toBe('0.5 1');
  });

  it('leaves the lapping dot’s path out of the server HTML, and sets it once hydrated', () => {
    const outline = <CircuitOutline outline={squareOutline} teamColour="#3671C6" tint="hover" />;
    const html = renderToString(outline);

    expect(html.split(squareOutline.path)).toHaveLength(2);
    expect(html).not.toContain('offset-path');

    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.append(container);
    const dot = container.querySelector<SVGGElement>('g')!;
    expect(dot.style.offsetPath).toBe('');

    let root: ReturnType<typeof hydrateRoot> | undefined;
    act(() => void (root = hydrateRoot(container, outline)));
    // jsdom spaces the path out as it parses it
    expect(dot.style.offsetPath).toMatch(/^path\("M ?100 400/);
    act(() => root?.unmount());
    container.remove();
  });

  it('only morphs for a card navigation, in a box of the circuit’s own shape', () => {
    const { container } = render(
      <CircuitOutline outline={squareOutline} transitionName="circuit-1" />
    );

    expect(transitions.get('circuit-1')).toMatchObject({
      share: { 'race-card': 'circuit-morph', default: 'none' },
      default: 'none'
    });
    const box = container.querySelector<HTMLElement>('[data-transition] > div');
    // The test outline's viewBox is 1000 by 500
    expect(box?.style.aspectRatio).toBe('1000 / 500');
    expect(box?.querySelector('svg')).not.toBeNull();
  });

  it('is drawn at once when a morph brings it in', () => {
    const leaving = motionValue(1);
    const arriving = motionValue(0);
    const other = motionValue(0);
    // The leaving page's outline has stopped listening by the time its `onShare` runs
    const card = render(
      <CircuitOutline outline={squareOutline} progress={leaving} transitionName="circuit-1" />
    );
    const onShare = transitions.get('circuit-1')?.onShare;
    card.unmount();
    render(
      <>
        <CircuitOutline outline={squareOutline} progress={arriving} transitionName="circuit-1" />
        <CircuitOutline outline={squareOutline} progress={other} transitionName="circuit-2" />
      </>
    );
    expect(arriving.get()).toBe(0);

    act(() => void onShare?.({ name: 'circuit-1' } as never, ['race-card']));

    expect(arriving.get()).toBe(1);
    expect(other.get()).toBe(0);
  });

  it('stops its own draw when a morph brings it in', async () => {
    const { container } = render(
      <CircuitOutline outline={squareOutline} transitionName="circuit-1" drawDuration={60} />
    );
    const tick = container.querySelector('line')!;
    expect(tick.style.opacity).toBe('0');

    share('circuit-1');

    // The start/finish tick shows once the line has closed the lap: 60 s away if it were drawing
    await vi.waitFor(() => expect(tick.style.opacity).toBe('1'));
  });
});
