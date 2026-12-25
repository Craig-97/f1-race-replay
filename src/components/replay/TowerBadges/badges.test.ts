import { badgesOf } from './badges';

describe('badgesOf', () => {
  it('has none for a row with nothing to mark', () => {
    expect(badgesOf({})).toEqual([]);
    expect(badgesOf({ penalty: null, investigated: false, fastest: false })).toEqual([]);
  });

  it('shows two at most: the penalty, the investigation, then the fastest lap', () => {
    const kinds = (row: Parameters<typeof badgesOf>[0]) => badgesOf(row).map(({ kind }) => kind);
    expect(kinds({ penalty: '5s', investigated: true, fastest: true })).toEqual([
      'penalty',
      'investigation'
    ]);
    expect(kinds({ investigated: true, fastest: true })).toEqual(['investigation', 'fastest']);
  });

  it.each([
    ['15s', '15 second penalty to serve'],
    ['DT', 'Drive-through penalty to serve'],
    ['SG', 'Stop-go penalty to serve']
  ])('says %s in words', (penalty, label) => {
    expect(badgesOf({ penalty })).toEqual([{ kind: 'penalty', text: penalty, label }]);
  });
});
