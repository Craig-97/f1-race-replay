import { render as rtlRender, screen } from '@testing-library/react/dist/index.js';
import { m, motion } from 'motion/react';
import { MotionProvider } from './MotionProvider';

// Testing Library without the test wrapper, so only this provider's LazyMotion is in play
describe('MotionProvider', () => {
  it('renders `m` elements', () => {
    rtlRender(
      <MotionProvider>
        <m.p animate={{ opacity: 1 }}>Lights out</m.p>
      </MotionProvider>
    );
    expect(screen.getByText('Lights out')).toBeInTheDocument();
  });

  it('rejects a full `motion` element, which would load every feature again', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() =>
      rtlRender(
        <MotionProvider>
          <motion.p>Lights out</motion.p>
        </MotionProvider>
      )
    ).toThrow(/LazyMotion/);
  });
});
