import { Activity } from 'react';
import { render } from '@testing-library/react';
import { landAtTop, useTopLanding } from './useTopLanding';

const Page = () => {
  useTopLanding();
  return null;
};

const page = (hidden = false) => (
  <Activity mode={hidden ? 'hidden' : 'visible'}>
    <Page />
  </Activity>
);

const at = (pathname: string) => window.history.pushState(null, '', pathname);

describe('useTopLanding', () => {
  const scrollTo = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('scrollTo', scrollTo);
    scrollTo.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    at('/');
  });

  it('starts the page it was asked for at the top, at once', () => {
    landAtTop('/races/2025/abu-dhabi');
    at('/races/2025/abu-dhabi');

    render(<Page />);

    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: 'instant' });
  });

  it('leaves a page nobody asked for where the browser puts it', () => {
    at('/races/2025/abu-dhabi');

    render(<Page />);

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('forgets the request when another page arrives first', () => {
    landAtTop('/races/2025/abu-dhabi');
    at('/races/2025/qatar');
    const other = render(<Page />);
    other.unmount();

    at('/races/2025/abu-dhabi');
    render(<Page />);

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('works for a page shown again from hiding, and only when asked', () => {
    at('/races/2025/abu-dhabi');
    const view = render(page());

    // Back to it, say: the browser restores the scroll
    view.rerender(page(true));
    view.rerender(page());
    expect(scrollTo).not.toHaveBeenCalled();

    view.rerender(page(true));
    landAtTop('/races/2025/abu-dhabi');
    view.rerender(page());
    expect(scrollTo).toHaveBeenCalledOnce();
  });
});
