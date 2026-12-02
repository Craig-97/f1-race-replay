// jest-dom adds custom matchers for asserting on DOM nodes, e.g. toHaveTextContent
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
});
