import { renderHook } from '@testing-library/react';
import { usePositionFlash } from './usePositionFlash';

const setup = (enabled = true) =>
  renderHook(({ position, on }) => usePositionFlash(position, { enabled: on }), {
    initialProps: { position: 5, on: enabled }
  });

describe('usePositionFlash', () => {
  it('starts without a flash', () => {
    expect(setup().result.current).toBeNull();
  });

  it('flashes a gain moving up and a loss moving down, with a new id each time', () => {
    const { result, rerender } = setup();

    rerender({ position: 3, on: true });
    const gain = result.current;
    expect(gain?.kind).toBe('gain');
    rerender({ position: 4, on: true });

    expect(result.current?.kind).toBe('loss');
    expect(result.current?.id).not.toBe(gain?.id);
  });

  it('keeps the flash while the position stays', () => {
    const { result, rerender } = setup();
    rerender({ position: 3, on: true });
    const flash = result.current;

    rerender({ position: 3, on: true });

    expect(result.current).toBe(flash);
  });

  it("doesn't flash while disabled", () => {
    const { result, rerender } = setup(false);

    rerender({ position: 2, on: false });

    expect(result.current).toBeNull();
  });
});
