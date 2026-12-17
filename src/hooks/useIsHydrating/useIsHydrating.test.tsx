import { useState } from 'react';
import { renderToString } from 'react-dom/server';
import { render, screen } from '@testing-library/react';
import { useIsHydrating } from './useIsHydrating';

/* Shows what the hook said on the first render, and what it says now */
const Probe = () => {
  const isHydrating = useIsHydrating();
  const [first] = useState(isHydrating);
  return <p>{`${first} ${isHydrating}`}</p>;
};

describe('useIsHydrating', () => {
  it('is true on the server', () => {
    expect(renderToString(<Probe />)).toContain('true true');
  });

  it('is true while hydrating server HTML, then false', () => {
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(<Probe />);

    render(<Probe />, { container, hydrate: true });

    expect(screen.getByText('true false')).toBeInTheDocument();
  });

  it('is false in a render on the client alone', () => {
    render(<Probe />);

    expect(screen.getByText('false false')).toBeInTheDocument();
  });
});
