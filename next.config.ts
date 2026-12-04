import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * Sizes in bytes of the site's own image files, for the loading screen: it weighs the first screen's
 * images and textures by their size before they arrive (see src/lib/loading/build-plan.ts). Keyed by
 * URL path for public/ files (`/images/…`) and by project path for imported ones (`src/assets/…`).
 */
function imageSizes(): Record<string, number> {
  const sizes: Record<string, number> = {};
  const walk = (dir: string, key: (file: string) => string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file, key);
      else if (/\.(webp|png|jpe?g|avif)$/i.test(entry.name)) sizes[key(file)] = statSync(file).size;
    }
  };
  const root = process.cwd();
  const posix = (file: string) => file.split(path.sep).join('/');
  walk(path.join(root, 'public', 'images'), (file) => `/${posix(path.relative(path.join(root, 'public'), file))}`);
  walk(path.join(root, 'src', 'assets'), (file) => posix(path.relative(root, file)));
  return sizes;
}

// Same options create-next-app 16.4 sets for new apps; both become the default in the next major.
const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  env: {
    // The footer's copyright year, fixed when the site is built: the page stays fully static and never
    // revalidates, which is what the Cloudflare deployment's static-assets cache expects.
    BUILD_YEAR: String(new Date().getFullYear()),
    LOADING_IMAGE_SIZES: JSON.stringify(imageSizes()),
  },
};

export default nextConfig;
