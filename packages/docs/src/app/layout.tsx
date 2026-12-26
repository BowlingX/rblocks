import type { Metadata } from 'next'

import './global.css'
import '@rblocks/core/style.css'
import { Inter } from 'next/font/google'
import Script from 'next/script'

import { siteName } from '@/lib/metadata'
import { siteUrl } from '@/lib/site'

import { Provider } from './provider'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
})

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteName, template: `%s · ${siteName}` },
}

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${inter.className} ${inter.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="flex min-h-screen flex-col">
        <Provider>{children}</Provider>
        <Script
          src="https://scripts.simpleanalyticscdn.com/latest.js"
          data-detect-404="true"
          data-ignore-pages="/scene/*"
        />
      </body>
    </html>
  )
}
