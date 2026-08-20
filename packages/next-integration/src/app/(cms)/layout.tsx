import type React from 'react'

import type { Metadata } from 'next'

import '../../globals.css'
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

const fontRootVariables = `:root { --font-marcellus: ${marcellus.style.fontFamily}; --font-manrope: ${manrope.style.fontFamily}; }`

export const metadata: Metadata = {
  title: 'Adonis Hotels · Greece',
  description:
    'Five family-owned houses across the Greek islands. The Aegean, without hurry.',
  robots: { index: false, follow: false },
}

export default function CmsRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body
        className={`${marcellus.variable} ${manrope.variable} min-h-screen`}
      >
        <style href="adonis-font-vars" precedence="high">
          {fontRootVariables}
        </style>
        {children}
      </body>
    </html>
  )
}
