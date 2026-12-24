import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { storeName } from '@/lib/store';
import { text } from '@/lib/text';
import './globals.css';

export const metadata: Metadata = {
  title: { default: text.siteName, template: `%s · ${text.siteName}` },
  description: text.description,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#191919' },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  await connection(); // render per request: the script nonce in proxy.ts is never reused
  return (
    <html lang="en-CA">
      <body>
        <a className="skip" href="#content">{text.skip}</a>
        <header className="site-header">
          <Link href="/">{text.siteName}</Link>
        </header>
        <p className="notice">{text.sampleNotice}</p>
        <main id="content" tabIndex={-1}>{children}</main>
        <footer>
          <p>{text.pricesNote}</p>
          <p>{text.unofficial(storeName())}</p>
        </footer>
      </body>
    </html>
  );
}
