// Shared by both test projects (node and jsdom). DOM-only setup lives in setupDom.ts
import { vi } from 'vitest';

// `server-only` throws outside a React Server environment; tests import server modules directly
vi.mock('server-only', () => ({}));

// Tests of the OpenF1 path use real races' session keys, so no race is committed unless a test
// says so: `vi.unmock('~/lib/data/committedRaces')` reads the real files, or mock it in the test
vi.mock('~/lib/data/committedRaces', () => ({
  getCommittedReplay: () => undefined,
  getCommittedResults: () => ({}),
  getCommittedWeekend: () => undefined,
  committedReplayKeys: () => []
}));

// No test may reach the network, OpenF1 above all: it's a free community API. Tests stub or spy
// on `fetch` for what they need; restoring those mocks returns here, not to the real one
globalThis.fetch = input => {
  const url = input instanceof Request ? input.url : String(input);
  return Promise.reject(
    new Error(`Tests must not reach the network: fetch(${url}). Stub fetch in the test.`)
  );
};
