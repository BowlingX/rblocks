import type { Metadata } from 'next'
import './globals.css'
import type React from 'react'

export const metadata: Metadata = {
  title: 'Blocks Example',
  description: 'Minimal example consuming @rblocks/core dist bundle',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  )
}
