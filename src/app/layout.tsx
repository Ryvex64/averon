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
  // The share image is the opengraph-image.jpg file convention (a 1200×630 shot of the hero).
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
