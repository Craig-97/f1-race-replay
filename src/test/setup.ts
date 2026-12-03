// jest-dom adds custom matchers for asserting on DOM nodes, e.g. toHaveTextContent
import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// `server-only` throws outside a React Server environment; tests import server modules directly
vi.mock('server-only', () => ({}));

// jsdom has no ResizeObserver: nothing resizes in tests
globalThis.ResizeObserver ??= class {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
};

afterEach(() => {
  cleanup();
});
