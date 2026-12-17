import { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // 'use cache' + cacheLife instead of route-level revalidate; App Shells for unlisted params.
  //
  // `'use cache: remote'` entries (src/lib/data) go to Vercel's Runtime Cache. Their keys hash the
  // function's code and the Next version (`durableUseCacheEntries`, on by default), plus a
  // function ID salted with the Server Actions encryption key. So they outlive a deploy only while
  // that key stays the same: set NEXT_SERVER_ACTIONS_ENCRYPTION_KEY in Vercel. Without it, the
  // key lives in the build cache (.next/cache/.rscinfo) and is replaced every 14 days. Vercel's
  // handler may also scope entries to one deployment: compare an older race's replay on two
  // deploys before relying on entries outliving one.
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  // A build makes just over 30 OpenF1 requests, so some wait for the next minute. This allows
  // for that wait: a page may take 3 minutes, and a 'use cache' fill 90% of it (default 54 s,
  // which a queued request can overrun)
  staticPageGenerationTimeout: 180,
  experimental: {
    // Every route segment is prefetched as its own file. By default Next folds a small one into its
    // child's file, deciding by gzipped size, so a race page's App Shell and a generated race page
    // can disagree about which files exist. The router predicts one race's route tree from
    // another's, then asks the shell for a file it hasn't got: a 404 in the console on hover. A
    // `maxSize` threshold only holds until the race layouts or their skeletons change size
    prefetchInlining: false,
    // One build worker: each worker has its own OpenF1 throttle, and together they overrun
    // OpenF1's 30-requests-a-minute limit (429s). Sets the worker count (next/dist/build getNumberOfWorkers); the site
    // prerenders well under 100 pages.
    cpus: 1
  },
  turbopack: {
    // `motion/react` is framer-motion's own exports, re-exported through a namespace object
    // (`import * as fm`), which stops Turbopack tree-shaking it: every page got all of Motion,
    // layout and drag included, whatever it used. framer-motion's entry is plain re-exports, and
    // motion pins it to its own version, so code keeps importing `motion/react`. The alias finds the
    // copy npm hoists to node_modules: if another package ever needs a different framer-motion,
    // check `npm ls framer-motion` shows one version
    resolveAlias: { 'motion/react': 'framer-motion' },
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css'
      }
    }
  }
};

export default nextConfig;
