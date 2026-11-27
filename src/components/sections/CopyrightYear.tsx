import { cacheLife } from 'next/cache';

/**
 * The current year for the copyright line. With cacheComponents on, reading the clock during the
 * prerender is an error unless the value is cached; this one is refreshed daily.
 */
export default async function CopyrightYear() {
  'use cache';
  cacheLife('days');
  return new Date().getFullYear();
}
