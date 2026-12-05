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
    // A route segment under this many gzipped bytes travels inside its child's prefetch (default
    // 2048). Kept below the size of the race result layout's App Shell, which at the default is
    // inlined there but not on a generated race page: the router predicts one race's tree from
    // another's, then asks the shell for a segment it hasn't got (a 404 in the console on hover)
    prefetchInlining: { maxSize: 512 },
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
