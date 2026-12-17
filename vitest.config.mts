import { statSync } from 'fs';
import path from 'path';
import { configDefaults, defineConfig } from 'vitest/config';
import { BaseSequencer, TestSpecification } from 'vitest/node';
import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';

// Tests that need a DOM: components (.tsx), hooks (renderHook) and the preferences, which use
// localStorage and storage events. Every other .test.ts (src, and .ts or .mts in scripts) is pure
// logic and runs in Node
const DOM_TESTS = [
  'src/**/*.test.tsx',
  'src/hooks/**/*.test.ts',
  'src/lib/preferences/**/*.test.ts'
];

// The default sequencer queues one project after the other, so the node project's slow files
// would start last and trail the run. Queue every file longest first instead (failed first, then
// by the last run's duration, or by size when there's no result yet), so both projects share the
// workers from the start
class LongestFirstSequencer extends BaseSequencer {
  override async sort(files: TestSpecification[]) {
    const results = new Map(
      files.map(spec => [spec, this.ctx.cache.getTestSpecificationResult(spec)])
    );
    // Failed files first, then files with no result yet (as the default sequencer does)
    const rank = (spec: TestSpecification) => {
      const result = results.get(spec);
      if (!result) return 1;
      return result.failed ? 0 : 2;
    };
    const weights = new Map(
      files.map(spec => [spec, results.get(spec)?.duration ?? statSync(spec.moduleId).size])
    );
    return [...files].sort(
      (a, b) => rank(a) - rank(b) || (weights.get(b) ?? 0) - (weights.get(a) ?? 0)
    );
  }
}

export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  test: {
    globals: true,
    sequence: { sequencer: LongestFirstSequencer },
    testTimeout: 15000,
    // Styles don't affect behaviour under jsdom, so skip processing them
    css: false,
    exclude: [...configDefaults.exclude, '.next/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'text', 'json', 'html'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [...(configDefaults.coverage.exclude ?? []), 'src/test/**', '**/*.d.ts']
    },
    alias: [
      { find: '~', replacement: path.resolve(import.meta.dirname, './src') },
      // Components render inside the root MotionProvider, as on every page (src/test/render.tsx)
      {
        find: /^@testing-library\/react$/,
        replacement: path.resolve(import.meta.dirname, './src/test/render.tsx')
      }
    ],
    // Both projects extend this config and share its Vite server
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/**/*.test.ts', 'scripts/**/*.test.?(m)ts'],
          exclude: [...configDefaults.exclude, '.next/**', ...DOM_TESTS],
          setupFiles: ['./src/test/setup.ts']
        }
      },
      {
        extends: true,
        test: {
          name: 'jsdom',
          environment: 'jsdom',
          include: DOM_TESTS,
          setupFiles: ['./src/test/setup.ts', './src/test/setupDom.ts']
        }
      }
    ]
  }
});
