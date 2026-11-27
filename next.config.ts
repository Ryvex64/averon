import type { NextConfig } from 'next';

// Same options create-next-app 16.4 sets for new apps; both become the default in the next major.
const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The footer's copyright year, fixed when the site is built: the page stays fully static and never
  // revalidates, which is what the Cloudflare deployment's static-assets cache expects.
  env: { BUILD_YEAR: String(new Date().getFullYear()) },
};

export default nextConfig;
