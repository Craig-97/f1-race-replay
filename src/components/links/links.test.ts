import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(import.meta.dirname, '../..');

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });

// The replay barrel pulls in the tower, scrubber, driver panel and audio code
describe('the replay link’s group', () => {
  it('is the only place the replay link is exported from', () => {
    const replayBarrel = readFileSync(path.join(SRC, 'components/replay/index.ts'), 'utf8');
    const linksBarrel = readFileSync(path.join(SRC, 'components/links/index.ts'), 'utf8');

    expect(replayBarrel).not.toMatch(/PrefetchReplayLink/);
    expect(linksBarrel).toMatch(/\.\/PrefetchReplayLink/);
  });

  it('is never imported through the replay barrel', () => {
    const offenders = sourceFiles(SRC).filter(file => {
      const text = readFileSync(file, 'utf8');
      return /import\s*\{[^}]*\bPrefetchReplayLink\b[^}]*\}\s*from\s*'~\/components\/replay'/.test(
        text
      );
    });

    expect(offenders).toEqual([]);
  });
});
