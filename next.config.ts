import { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // 'use cache' + cacheLife instead of route-level revalidate; App Shells for unlisted params
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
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
