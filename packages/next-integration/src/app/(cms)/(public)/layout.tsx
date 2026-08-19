import type React from 'react'
import { Suspense } from 'react'

import { LayoutSymbol } from './layout-symbol'

export default function PublicPageLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Suspense fallback={null}>
        <LayoutSymbol slug="/layout/header" as="header" />
      </Suspense>
      <main className="flex-1">{children}</main>
      <Suspense fallback={null}>
        <LayoutSymbol slug="/layout/footer" as="footer" />
      </Suspense>
    </div>
  )
}
