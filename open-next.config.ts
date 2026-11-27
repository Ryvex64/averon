// OpenNext configuration for deploying to Cloudflare Workers (see wrangler.jsonc)
import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache';

const config = {
  // The site is fully prerendered and never revalidates, so pages are served straight from the
  // Worker's static assets: no R2 bucket or KV namespace to set up.
  ...defineCloudflareConfig({ incrementalCache: staticAssetsIncrementalCache }),
  // `npm run build` runs OpenNext itself (that's what Cloudflare's build calls), so OpenNext builds
  // Next.js with its own script rather than `npm run build`, which would loop.
  buildCommand: 'npm run build:next',
};

export default config;
