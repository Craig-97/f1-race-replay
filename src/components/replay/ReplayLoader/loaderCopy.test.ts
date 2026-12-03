// @vitest-environment node
import { loaderCopy } from './loaderCopy';

describe('loaderCopy', () => {
  it('says it is loading for the first 4 seconds', () => {
    expect(loaderCopy({ phase: 'loading', seconds: 0 })).toEqual({ title: 'Loading replay…' });
    expect(loaderCopy({ phase: 'loading', seconds: 3 }).title).toBe('Loading replay…');
  });

  it('explains a first build after 4 seconds, with a rough stage that moves on', () => {
    const at = (seconds: number) => loaderCopy({ phase: 'loading', seconds });

    expect(at(4)).toMatchObject({
      title: 'Building this replay for the first time.',
      detail: 'This takes up to a minute, then it’s instant for everyone.'
    });
    expect(at(4).step).toMatch(/OpenF1/);
    expect(at(20).step).toMatch(/Placing every car/);
    expect(at(90).step).toMatch(/Nearly there/);
  });

  it('says why it is retrying', () => {
    expect(loaderCopy({ phase: 'retrying', errorKind: 'building', seconds: 0 }).title).toBe(
      'Lots of people are building replays right now. Retrying…'
    );
    expect(loaderCopy({ phase: 'retrying', errorKind: 'network', seconds: 0 }).title).toBe(
      'Can’t reach the server. Retrying…'
    );
  });

  it('says the replay could not load, with a reason where one helps', () => {
    expect(loaderCopy({ phase: 'error', errorKind: 'building', seconds: 0 })).toEqual({
      title: 'Couldn’t load this replay.',
      detail: undefined
    });
    expect(loaderCopy({ phase: 'error', errorKind: 'not-replayable', seconds: 0 }).detail).toMatch(
      /isn’t complete enough/
    );
    // An unexpected refusal says nothing about the race's data
    expect(
      loaderCopy({ phase: 'error', errorKind: 'rejected', seconds: 0 }).detail
    ).toBeUndefined();
  });
});
