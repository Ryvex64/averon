import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { SITE } from '@/content/site';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: SITE.title,
  description: SITE.description,
  alternates: { canonical: '/' },
  // The share image is the opengraph-image.jpg file convention: the brand badge (assets/brand/averon-badge.webp)
  // centred on the starry page background at 1200×630. The convention can't take .webp, hence the JPEG copy.
  // Its absolute URL is built from metadataBase, so SITE.url must be the live host or previews come up empty.
  // Open Graph takes the title and description above, and the X card takes all three from Open Graph.
  openGraph: {
    type: 'website',
    url: '/',
    siteName: SITE.name,
    locale: 'en_US',
  },
  twitter: { card: 'summary_large_image' },
  // Google Search Console ownership check; keep it after verification, or Google un-verifies the site
  verification: {
    google: 'SW255y4MrcbNdfl4UK324c6j-ji3r6pD86Rgcx0ArD0',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  colorScheme: 'dark',
  themeColor: '#05071c',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
