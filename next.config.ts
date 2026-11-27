import type { NextConfig } from 'next';

// Same options create-next-app 16.4 sets for new apps; both become the default in the next major.
const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
