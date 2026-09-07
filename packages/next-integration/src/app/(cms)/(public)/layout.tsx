import type React from 'react'
import { Suspense } from 'react'

import { LayoutSymbol } from '@rblocks/next'

import { app } from '@/rblocks'

export default function PublicPageLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <>
      <Suspense fallback={null}>
        <LayoutSymbol app={app} slug="/layout/header" as="header" />
      </Suspense>
      <main className="min-h-svh">{children}</main>
      <Suspense fallback={null}>
        <LayoutSymbol app={app} slug="/layout/footer" as="footer" />
      </Suspense>
    </>
  )
}
