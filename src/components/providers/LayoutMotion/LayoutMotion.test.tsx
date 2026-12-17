import { render, screen, waitFor } from '@testing-library/react';
import { m, visualElementStore } from 'motion/react';
import { LayoutMotion } from './LayoutMotion';

// The layout tracking Motion attached to an element, if any
const projection = (element: HTMLElement) => visualElementStore.get(element)?.projection;

describe('LayoutMotion', () => {
  it('tracks the layout of elements that mounted before the layout features loaded', async () => {
    render(
      <LayoutMotion>
        <m.div layout="position">Before the chunk</m.div>
      </LayoutMotion>
    );
    const early = screen.getByText('Before the chunk');
    // Attached to the element itself, which is what lets a reorder animate
    await waitFor(() => expect(projection(early)?.instance).toBe(early));
  });

  it('tracks the layout of elements that mount once the features have loaded', async () => {
    render(
      <LayoutMotion>
        <m.div layout="position">After the chunk</m.div>
      </LayoutMotion>
    );
    const late = screen.getByText('After the chunk');
    await waitFor(() => expect(projection(late)?.instance).toBe(late));
  });
});
