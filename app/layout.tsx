import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';

import SiteNavigation from '@/widgets/site-navigation/ui/SiteNavigation';
import SiteNavigationVisibility from '@/widgets/site-navigation/ui/SiteNavigationVisibility';

import AppMotionProvider from '@/shared/ui/AppMotionProvider';
import ToastProvider from '@/shared/ui/ToastProvider';

import { siteDescription, siteTitle } from './_lib/seo';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = { title: siteTitle, description: siteDescription };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ko" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag() { window.dataLayer.push(arguments); }
              gtag('js', new Date());
            `,
          }}
        />
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-M27S2BFL" />
      </head>
      <body className="flex min-h-full flex-col">
        <AppMotionProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3"
          >
            본문으로 건너뛰기
          </a>
          <SiteNavigationVisibility>
            <SiteNavigation />
          </SiteNavigationVisibility>
          <ToastProvider>
            <div id="main-content" tabIndex={-1} className="flex flex-1 flex-col">
              {children}
            </div>
          </ToastProvider>
        </AppMotionProvider>
      </body>
    </html>
  );
}
