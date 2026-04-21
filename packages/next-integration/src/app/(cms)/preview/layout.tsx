import type React from 'react'

import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Preview',
}

export default function PreviewLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return children
}
