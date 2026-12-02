import { cn } from './cn';

describe('cn', () => {
  it('lets a later Tailwind class override an earlier one', () => {
    expect(cn('px-2 text-sm', false && 'hidden', 'px-4')).toBe('text-sm px-4');
  });
});
