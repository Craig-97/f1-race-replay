import { Activity } from 'react';
import { render, screen } from '@testing-library/react';
import { useHiddenCount } from './useHiddenCount';

const Keyed = () => <p key={useHiddenCount()}>element</p>;

const page = (mode: 'visible' | 'hidden') => (
  <Activity mode={mode}>
    <Keyed />
  </Activity>
);

describe('useHiddenCount', () => {
  it('gives the page a fresh element each time it comes back from being hidden', () => {
    const { rerender } = render(page('visible'));
    const first = screen.getByText('element');
    rerender(page('visible'));
    expect(screen.getByText('element')).toBe(first);

    rerender(page('hidden'));
    rerender(page('visible'));
    const second = screen.getByText('element');
    expect(second).not.toBe(first);
    expect(second).toBeVisible();

    rerender(page('hidden'));
    rerender(page('visible'));
    expect(screen.getByText('element')).not.toBe(second);
  });
});
