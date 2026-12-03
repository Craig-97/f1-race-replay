import { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // 'use cache' + cacheLife instead of route-level revalidate; App Shells for unlisted params
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  experimental: {
    // One build worker: each worker has its own OpenF1 throttle, and together they overrun
    // OpenF1's 30-requests-a-minute limit (429s, and the latest replay missing the 50 s
    // prerender limit). Sets the worker count (next/dist/build getNumberOfWorkers); the site
    // prerenders well under 100 pages.
    cpus: 1
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css'
      }
    }
  }
};

export default nextConfig;
