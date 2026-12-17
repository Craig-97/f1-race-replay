// Shared by both test projects (node and jsdom). DOM-only setup lives in setupDom.ts
import { vi } from 'vitest';

// `server-only` throws outside a React Server environment; tests import server modules directly
vi.mock('server-only', () => ({}));

// No test may reach the network, OpenF1 above all: it's a free community API. Tests stub or spy
// on `fetch` for what they need; restoring those mocks returns here, not to the real one
globalThis.fetch = input => {
  const url = input instanceof Request ? input.url : String(input);
  return Promise.reject(
    new Error(`Tests must not reach the network: fetch(${url}). Stub fetch in the test.`)
  );
};
