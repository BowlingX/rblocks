import type { Metadata } from 'next'

import { PreviewToolbar } from '@rblocks/next'

import { app } from '@/rblocks'

import './globals.css'
import '@rblocks/core/style.css'

export const metadata: Metadata = {
  title: '{{APP_NAME}}',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>
        <PreviewToolbar app={app}>{children}</PreviewToolbar>
      </body>
    </html>
  )
}
