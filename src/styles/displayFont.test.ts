import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(import.meta.dirname, '..');

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });

// Every quoted class string in a file
const classStrings = (text: string) =>
  [...text.matchAll(/(['"`])([^'"`\n]*\bfont-display\b[^'"`\n]*)\1/g)].map(match => match[2]);

/*
 * The root layout loads Barlow Semi Condensed at 600 and 700 upright and 700 italic only, so
 * italic display text has to be bold: semi-bold (or unweighted) italic would fall back or be
 * synthesised.
 */
describe('display font classes', () => {
  it('sets every italic display string in bold', () => {
    const offenders = sourceFiles(SRC).flatMap(file =>
      classStrings(readFileSync(file, 'utf8'))
        .filter(classes => /\bitalic\b/.test(classes) && !/\bfont-bold\b/.test(classes))
        .map(classes => `${path.relative(SRC, file)}: ${classes}`)
    );

    expect(offenders).toEqual([]);
  });

  it('uses only the loaded weights with the display face', () => {
    const offenders = sourceFiles(SRC).flatMap(file =>
      classStrings(readFileSync(file, 'utf8'))
        .filter(classes =>
          /\bfont-(thin|extralight|light|normal|medium|extrabold|black)\b/.test(classes)
        )
        .map(classes => `${path.relative(SRC, file)}: ${classes}`)
    );

    expect(offenders).toEqual([]);
  });

  it('loads three faces: 600 and 700 upright, 700 italic', () => {
    const layout = readFileSync(path.join(SRC, 'app/layout.tsx'), 'utf8');
    const calls = [...layout.matchAll(/Barlow_Semi_Condensed\(\{([^}]*)\}\)/g)].map(m => m[1]);

    expect(calls).toHaveLength(2);
    const [upright, italic] = calls;
    expect(upright).toMatch(/weight:\s*\['600',\s*'700'\]/);
    expect(upright).not.toMatch(/style/);
    expect(italic).toMatch(/weight:\s*'700'/);
    expect(italic).toMatch(/style:\s*'italic'/);
  });
});
