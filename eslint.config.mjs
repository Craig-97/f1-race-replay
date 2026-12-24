import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettierConfig from 'eslint-config-prettier/flat';
import importPlugin from 'eslint-plugin-import-x';
import prettier from 'eslint-plugin-prettier';
import unusedImports from 'eslint-plugin-unused-imports';

// no-restricted-syntax replaces rather than merges between config blocks, so each block below
// lists every selector it wants from these.
const NESTED_TERNARY = {
  // One ternary inside another at most; deeper goes in a lookup, a switch or early returns
  selector: 'ConditionalExpression > ConditionalExpression > ConditionalExpression',
  message:
    'Ternaries nest one deep at most. Use a lookup object, a switch or a helper with early returns.'
};
const OPENF1_MESSAGE =
  'OpenF1 is called only from src/lib/openf1 (server-only, Zod-validated). Use its getters.';
const OPENF1_URL = [
  { selector: 'Literal[value=/api\\.openf1\\.org/]', message: OPENF1_MESSAGE },
  { selector: 'TemplateElement[value.raw=/api\\.openf1\\.org/]', message: OPENF1_MESSAGE }
];
// no-restricted-imports replaces rather than merges too, so each block lists every path it wants
const MOTION_IMPORTS = [
  {
    name: 'framer-motion',
    message: "Use Motion: 'motion/react' (or 'motion/react-m' in a server component)."
  },
  {
    name: 'motion',
    message: "Import from 'motion/react' (or 'motion/react-m' in a server component)."
  },
  {
    // Full `motion` elements, which the strict root LazyMotion rejects
    name: 'motion/react-client',
    message: "In a server component use `m` elements: import * as m from 'motion/react-m'."
  }
];
// The root LazyMotion loads domAnimation (strict); full `motion` elements would bring every
// feature back onto every page, and domMax (layout, drag) loads on demand in useLayoutFeatures
const MOTION_COMPONENT = {
  name: 'motion/react',
  importNames: ['motion'],
  message: 'Use `m` (`<m.div>`, `m.create(Link)`): the root LazyMotion supplies its features.'
};
const MOTION_DOM_MAX = {
  name: 'motion/react',
  importNames: ['domMax'],
  message: 'Wrap layout animations in <LayoutMotion>: it loads domMax after hydration.'
};
// The replay barrel registers the whole player (tower, scrubber, driver panel, audio). Matches
// `~/components/replay` and relative forms (`../../replay`, `../../components/replay`), with or
// without `/index`
const REPLAY_BARREL = {
  regex: '^(~/components/|(\\.\\./)+(components/)?)(replay|qualifyingReplay)(/index(\\.tsx?)?)?/?$',
  message:
    "Only the replay pages show the whole player; its barrel adds ~100 KB to any other page. Import a single piece from its own folder. The replay link is in '~/components/links'."
};
const USE_CLIENT = {
  selector: "Program > ExpressionStatement[directive='use client']",
  message:
    "Pages and layouts stay Server Components. Put 'use client' on the smallest leaf that needs it."
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // Turns off ESLint's formatting rules; Prettier owns formatting (run through prettier/prettier)
  prettierConfig,
  {
    files: ['**/*.{ts,tsx,js,jsx,mjs,mts}'],
    plugins: {
      'import-x': importPlugin,
      prettier,
      'unused-imports': unusedImports
    },
    rules: {
      'prettier/prettier': 'error',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^(_|key$)',
          varsIgnorePattern: '^(_|key$)',
          caughtErrorsIgnorePattern: '^_'
        }
      ],
      '@typescript-eslint/no-unused-expressions': ['error', { allowTernary: true }],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'no-type-imports' }],
      '@typescript-eslint/no-empty-function': 'warn',
      // Two arguments at most; more, or anything optional or a flag, go in one options object
      'max-params': 'off',
      '@typescript-eslint/max-params': ['error', { max: 2 }],
      'no-restricted-syntax': ['error', NESTED_TERNARY, ...OPENF1_URL],
      'no-restricted-imports': [
        'error',
        { paths: [...MOTION_IMPORTS, MOTION_COMPONENT, MOTION_DOM_MAX] }
      ],
      // eslint-config-next brings eslint-plugin-import; import-x owns ordering here
      'import/order': 'off',
      'import-x/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', ['sibling', 'parent'], 'index', 'unknown'],
          pathGroups: [
            { pattern: 'react', group: 'external', position: 'before' },
            { pattern: '{next,next/**}', group: 'external', position: 'before' },
            { pattern: '@**/**', group: 'external', position: 'after' },
            { pattern: '{motion,motion/**}', group: 'external', position: 'after' },
            { pattern: '~/{app,components}{,/**}', group: 'internal', position: 'before' },
            {
              pattern: '~/{hooks,lib,constants,state}{,/**}',
              group: 'internal',
              position: 'before'
            },
            { pattern: '**.css', group: 'unknown', position: 'after' }
          ],
          pathGroupsExcludedImportTypes: ['react', 'next'],
          'newlines-between': 'never',
          alphabetize: { order: 'asc', caseInsensitive: true }
        }
      ],
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'warn',
        {
          vars: 'all',
          args: 'after-used',
          argsIgnorePattern: '^(_|key$)',
          varsIgnorePattern: '^(_|key$)',
          caughtErrorsIgnorePattern: '^_'
        }
      ]
    }
  },
  {
    // The data layer and tests may name OpenF1's URL
    files: ['src/lib/openf1/**', '**/*.test.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', NESTED_TERNARY] }
  },
  {
    files: ['src/app/**/{page,layout}.tsx'],
    rules: { 'no-restricted-syntax': ['error', NESTED_TERNARY, ...OPENF1_URL, USE_CLIENT] }
  },
  {
    // Everywhere but the player itself, and the pages that show it (tests are
    // covered by the block below, which comes later)
    files: ['src/components/**', 'src/app/**'],
    ignores: [
      'src/components/replay/**',
      'src/components/qualifyingReplay/**',
      'src/app/races/*/*/replay/**',
      'src/app/races/*/*/sprint/replay/**',
      'src/app/races/*/*/{qualifying,sprint-qualifying}/replay/**'
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [...MOTION_IMPORTS, MOTION_COMPONENT, MOTION_DOM_MAX],
          patterns: [REPLAY_BARREL]
        }
      ]
    }
  },
  {
    // Tests may render full `motion` elements and mock Motion's exports
    files: ['**/*.test.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', { paths: MOTION_IMPORTS }] }
  },
  {
    // The one place domMax is named, behind a dynamic import
    files: ['src/hooks/useLayoutFeatures/features.ts'],
    rules: { 'no-restricted-imports': ['error', { paths: [...MOTION_IMPORTS, MOTION_COMPONENT] }] }
  },
  globalIgnores(['.next/**', 'out/**', 'build/**', 'coverage/**', 'next-env.d.ts'])
]);
