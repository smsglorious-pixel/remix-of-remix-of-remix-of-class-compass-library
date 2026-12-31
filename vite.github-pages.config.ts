// External hosting only; the normal Lovable runtime remains unchanged.
import { defineConfig } from '@lovable.dev/vite-tanstack-config';
import { githubPagesPaths } from './scripts/github-pages-config';

// GitHub's user-site origin, never a repository preview or Lovable hostname.
process.env['VITE_PUBLIC_SITE_URL'] ??= 'https://fresh-teacher.github.io';
// Public relay address only; the TMDB credential stays in the published app.
process.env['VITE_MOVIE_DATA_ORIGIN'] ??= 'https://project--51ee8389-7178-40d9-9912-9f11e7bfc0dc.lovable.app';

export default defineConfig({
  nitro: false,
  tanstackStart: {
    server: { entry: 'server' },
    pages: githubPagesPaths().map(path => ({ path })),
    prerender: { enabled: true, autoStaticPathsDiscovery: false, crawlLinks: false, failOnError: true, concurrency: 4 },
    spa: { enabled: true, maskPath: '/_shell' },
  },
});
