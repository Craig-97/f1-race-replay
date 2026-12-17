import { Suspense } from 'react';
import { Metadata, Viewport } from 'next';
import { Barlow_Semi_Condensed, Geist, Geist_Mono } from 'next/font/google';
import { IntroTracker, SiteFooter, SiteHeader } from '~/components/layout';
import { MotionProvider, QueryProvider } from '~/components/providers';
import { cn } from '~/lib/cn';
import '~/styles/index.css';

/*
 * The display face in the three cuts the app uses: semi-bold and bold upright (buttons, tabs,
 * card titles), and bold italic (headings, the timing tower and driver codes). next/font loads
 * every weight × style pair of one call, so the italic is its own call; both declare the same
 * family, which the browser joins into one, so `--font-barlow` covers all three. Nothing reads
 * `--font-barlow-italic`: its class on <html> is only there so the italic call is used.
 */
const barlow = Barlow_Semi_Condensed({
  weight: ['600', '700'],
  subsets: ['latin'],
  variable: '--font-barlow'
});
const barlowItalic = Barlow_Semi_Condensed({
  weight: '700',
  style: 'italic',
  subsets: ['latin'],
  variable: '--font-barlow-italic'
});
const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
// Every time, gap and lap figure
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: 'Race Replay', template: '%s · Race Replay' },
  description: 'Rewatch Formula 1 races as live timing, built from OpenF1 data.'
};

export const viewport: Viewport = {
  themeColor: '#0a0a0b',
  colorScheme: 'dark'
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={cn(
        barlow.variable,
        barlowItalic.variable,
        geistSans.variable,
        geistMono.variable,
        'h-full antialiased'
      )}>
      <body className="flex min-h-full flex-col">
        {/* Its pathname isn't known while a page's shell is prerendered */}
        <Suspense>
          <IntroTracker />
        </Suspense>
        <MotionProvider>
          <SiteHeader />
          <main id="main" className="flex flex-1 flex-col">
            <QueryProvider>{children}</QueryProvider>
          </main>
          <SiteFooter />
        </MotionProvider>
      </body>
    </html>
  );
}
