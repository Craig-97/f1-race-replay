import { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // 'use cache' + cacheLife instead of route-level revalidate; App Shells for unlisted params
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  // A build makes just over 30 OpenF1 requests, so some wait for the next minute. This allows
  // for that wait: a page may take 3 minutes, and a 'use cache' fill 90% of it (default 54 s,
  // which a queued request can overrun)
  staticPageGenerationTimeout: 180,
  experimental: {
    // One build worker: each worker has its own OpenF1 throttle, and together they overrun
    // OpenF1's 30-requests-a-minute limit (429s). Sets the worker count (next/dist/build getNumberOfWorkers); the site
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
