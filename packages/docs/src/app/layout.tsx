import type { Metadata } from 'next'

import './global.css'
import '@rblocks/core/style.css'
import { Inter } from 'next/font/google'

import { siteUrl } from '@/lib/site'

import { Provider } from './provider'

const inter = Inter({
  subsets: ['latin'],
})

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
}

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={inter.className}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="flex min-h-screen flex-col">
        <Provider>{children}</Provider>
      </body>
    </html>
  )
}
