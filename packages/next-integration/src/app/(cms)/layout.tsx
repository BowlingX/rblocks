import type { Metadata } from 'next'

import '@/globals.css'
import '@rblocks/core/style.css'
import { Manrope, Marcellus } from 'next/font/google'

const marcellus = Marcellus({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-marcellus',
})

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
})

export const metadata: Metadata = {
  title: 'Adonis Hotels · Greece',
  description:
    'Five family-owned houses across the Greek islands. The Aegean, without hurry.',
  robots: { index: false, follow: false },
}

export default function CmsRootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body
        className={`${marcellus.variable} ${manrope.variable} min-h-screen`}
      >
        {children}
      </body>
    </html>
  )
}
