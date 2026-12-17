// @vitest-environment node
import { notFound } from 'next/navigation';
import { rethrowFresh } from './rethrowFresh';

describe('rethrowFresh', () => {
  it('throws a new error with its own message, keeping the original as the cause', () => {
    const nested = new Error('An error occurred in the Server Components render.');

    expect(() => rethrowFresh('Standings 42: race result', nested)).toThrow(
      expect.objectContaining({ message: 'Standings 42: race result failed', cause: nested })
    );
  });

  it("lets Next's own control-flow errors through untouched", () => {
    let control: unknown;
    try {
      notFound();
    } catch (error) {
      control = error;
    }

    expect(() => rethrowFresh('Standings 42: race result', control)).toThrow(control as Error);
  });
});
