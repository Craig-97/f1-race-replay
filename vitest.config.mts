import path from 'path';
import { configDefaults, defineConfig } from 'vitest/config';
import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  test: {
    globals: true,
    testTimeout: 15000,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    // Styles don't affect behaviour under jsdom, so skip processing them
    css: false,
    exclude: [...configDefaults.exclude, '.next/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [...(configDefaults.coverage.exclude ?? []), 'src/test/**']
    },
    alias: [
      { find: '~', replacement: path.resolve(import.meta.dirname, './src') },
      // Components render inside the root MotionProvider, as on every page (src/test/render.tsx)
      {
        find: /^@testing-library\/react$/,
        replacement: path.resolve(import.meta.dirname, './src/test/render.tsx')
      }
    ]
  }
});
