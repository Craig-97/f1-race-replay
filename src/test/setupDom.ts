// Setup for the jsdom test project only, after setup.ts
// jest-dom adds custom matchers for asserting on DOM nodes, e.g. toHaveTextContent
import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// jsdom has no ResizeObserver: nothing resizes in tests
globalThis.ResizeObserver ??= class {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
};

// Nor an IntersectionObserver: nothing scrolls into view unless a test mocks `inView`
globalThis.IntersectionObserver ??= class {
  root = null;
  rootMargin = '';
  scrollMargin = '';
  thresholds = [];
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = () => [];
};

// Nor `matchMedia` (no media query matches unless a test mocks it) or `scrollIntoView`. A file
// may still opt into node with `@vitest-environment node`, with no window at all
if (typeof window !== 'undefined') {
  window.matchMedia ??= (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: () => false
    }) satisfies MediaQueryList;
  Element.prototype.scrollIntoView ??= vi.fn();
  // jsdom has the audio element but plays nothing, and logs an error for trying
  HTMLMediaElement.prototype.play = async () => {};
  HTMLMediaElement.prototype.pause = () => {};
  HTMLMediaElement.prototype.load = () => {};
}

afterEach(() => {
  cleanup();
});
