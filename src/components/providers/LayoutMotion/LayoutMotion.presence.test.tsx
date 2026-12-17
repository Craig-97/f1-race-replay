import { render, screen, waitFor } from '@testing-library/react';
import { AnimatePresence, m, MotionGlobalConfig, visualElementStore } from 'motion/react';
import { LayoutMotion } from './LayoutMotion';

/*
 * What happens to the elements below LayoutMotion in the moments before the layout features'
 * chunk lands, on a page's first load (its own file, so the chunk hasn't loaded yet)
 */
const Rows = ({ rows }: { rows: string[] }) => (
  <LayoutMotion>
    <ul>
      <AnimatePresence initial={false}>
        {rows.map(row => (
          <m.li
            key={row}
            layout="position"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}>
            {row}
          </m.li>
        ))}
      </AnimatePresence>
    </ul>
  </LayoutMotion>
);

describe('LayoutMotion before its chunk lands', () => {
  beforeEach(() => {
    MotionGlobalConfig.instantAnimations = true;
  });
  afterEach(() => {
    MotionGlobalConfig.instantAnimations = false;
  });

  it('still removes a row that left before the chunk landed, rather than leaving it stuck', async () => {
    const { rerender } = render(<Rows rows={['VER', 'NOR', 'LEC']} />);
    // NOR drops out of the list straight after hydration, before Motion can animate anything
    rerender(<Rows rows={['VER', 'LEC']} />);
    await waitFor(() => expect(screen.queryByText('NOR')).not.toBeInTheDocument());
    expect(screen.getByText('VER')).toBeInTheDocument();
    expect(screen.getByText('LEC')).toBeInTheDocument();
  });

  it('runs the entrance of a row that arrived before the chunk landed', async () => {
    const { rerender } = render(<Rows rows={['VER']} />);
    rerender(<Rows rows={['VER', 'PIA']} />);
    const pia = screen.getByText('PIA');
    await waitFor(() => expect(visualElementStore.get(pia)?.projection?.instance).toBe(pia));
    await waitFor(() => expect(pia).toHaveStyle({ opacity: '1' }));
  });
});
