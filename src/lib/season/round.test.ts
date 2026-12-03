// @vitest-environment node
import { assignRounds } from './round';

describe('assignRounds', () => {
  it('numbers races in order and skips cancelled ones', () => {
    expect(
      assignRounds([
        { isCancelled: false },
        { isCancelled: false },
        { isCancelled: true },
        { isCancelled: true },
        { isCancelled: false }
      ])
    ).toEqual([1, 2, null, null, 3]);
  });
});
