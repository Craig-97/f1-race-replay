import { render } from '@testing-library/react';
import { Classification } from '../Classification';
import { ClassificationSkeleton } from './ClassificationSkeleton';
import { sampleClassification } from '~/test/races';

const headers = (container: HTMLElement) =>
  [...container.querySelectorAll('thead th')].map(header => header.className);

describe('ClassificationSkeleton', () => {
  it('has the real table’s columns, so nothing moves when the result arrives', () => {
    const skeleton = render(<ClassificationSkeleton />).container;
    const real = render(
      <Classification classification={sampleClassification} year={2025} />
    ).container;
    expect(headers(skeleton)).toEqual(headers(real));
    expect(skeleton.querySelector('tbody tr')!.children).toHaveLength(
      real.querySelector('tbody tr')!.children.length
    );
  });

  it('shows a full grid, hidden from screen readers', () => {
    const { container } = render(<ClassificationSkeleton />);
    expect(container.querySelectorAll('tbody tr')).toHaveLength(20);
    expect(container.querySelector('table')).toHaveAttribute('aria-hidden', 'true');
  });
});
