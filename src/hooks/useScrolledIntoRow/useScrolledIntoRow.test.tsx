import { render } from '@testing-library/react';
import { useScrolledIntoRow } from './useScrolledIntoRow';

const Row = ({ index }: { index: number }) => {
  const { scroller, list } = useScrolledIntoRow<HTMLDivElement, HTMLUListElement>(index);
  return (
    <div ref={scroller} data-testid="row">
      <ul ref={list}>
        <li />
        <li />
        <li />
      </ul>
    </div>
  );
};

/* A 100px wide row of three 100px items */
const layOut = ({ content }: { content: number }) => {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(content);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const at = this.tagName === 'LI' ? [...this.parentElement!.children].indexOf(this) : 0;
    return new DOMRect(at * 100, 0, 100, 10);
  });
};

describe('useScrolledIntoRow', () => {
  const scrollTo = vi.fn();
  beforeEach(() => {
    scrollTo.mockClear();
    Element.prototype.scrollTo = scrollTo;
  });
  afterEach(() => vi.restoreAllMocks());

  it('centres the item at once, then scrolls smoothly to the next', () => {
    layOut({ content: 300 });
    const { rerender } = render(<Row index={1} />);
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 100, behavior: 'instant' });

    rerender(<Row index={2} />);
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 200, behavior: 'smooth' });
  });

  it('leaves a row that fits alone', () => {
    layOut({ content: 100 });
    render(<Row index={2} />);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
