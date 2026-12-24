import { createRequire } from 'node:module';
import path from 'node:path';
import { NextConfig } from 'next';

/*
 * The `motion/react` alias below points at the `framer-motion` this project resolves, while
 * `motion/react-m` and the rest of `motion` use the copy `motion` resolves. Two copies would give
 * `m` elements a different LazyMotion context, and they would silently never animate, so stop the
 * build instead
 */
const assertOneFramerMotion = () => {
  const fromProject = createRequire(path.join(import.meta.dirname, 'package.json'));
  const fromMotion = createRequire(fromProject.resolve('motion/package.json'));
  const ours = fromProject.resolve('framer-motion/package.json');
  const motions = fromMotion.resolve('framer-motion/package.json');
  if (ours !== motions) {
    throw new Error(
      `motion uses ${motions}, but the motion/react alias resolves ${ours}. Run \`npm ls framer-motion\` and dedupe to the version motion pins.`
    );
  }
};
assertOneFramerMotion();

// Cheap hardening. A script policy isn't worth its upkeep on a site with no login or user data
const SECURITY_HEADERS = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // No page is meant to be framed (clickjacking); OG images are fetched, not framed
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" }
];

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
  // The committed races and standings are read from disk (src/lib/data/committedRaces.ts,
  // seasonStats.ts), so each server
  // function needs them beside it
  outputFileTracingIncludes: { '/**': ['./src/data/races/*', './src/data/standings/*'] },
  images: {
    // F1's driver photos (`DriverPhoto`), from the two hosts OpenF1's links use
    remotePatterns: ['media.formula1.com', 'www.formula1.com'].map(hostname => ({
      protocol: 'https',
      hostname,
      pathname: '/**'
    })),
    // Seconds: a photo changes a few times a season at most
    minimumCacheTTL: 7 * 24 * 60 * 60
  },
  headers: async () => [{ source: '/:path*', headers: SECURITY_HEADERS }],
  experimental: {
    // Every route segment is prefetched as its own file. By default Next folds a small one into its
    // child's file, deciding by gzipped size, so a race page's App Shell and a generated race page
    // can disagree about which files exist. The router predicts one race's route tree from
    // another's, then asks the shell for a file it hasn't got: a 404 in the console on hover. A
    // `maxSize` threshold only holds until the race layouts or their skeletons change size
    prefetchInlining: false,
    // One build worker: each worker has its own OpenF1 throttle, and together they overrun OpenF1's
    // 30-requests-a-minute limit (429s). Sets the worker count (next/dist/build
    // getNumberOfWorkers); the site prerenders about 140 pages, most from committed data.
    cpus: 1,
    // The `instant()` e2e test (npm run test:e2e) needs Next's testing API in a production build.
    // Only a local test build sets this, and never a production deploy
    exposeTestingApiInProductionBuild:
      process.env.EXPOSE_TESTING_API === '1' && process.env.VERCEL_ENV !== 'production'
  },
  turbopack: {
    // `motion/react` is framer-motion's own exports, re-exported through a namespace object
    // (`import * as fm`), which stops Turbopack tree-shaking it: every page got all of Motion,
    // layout and drag included, whatever it used. framer-motion's entry is plain re-exports, and
    // motion pins it to its own version, so code keeps importing `motion/react`. The alias finds
    // the copy npm hoists to node_modules; assertOneFramerMotion checks it is the one motion uses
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
