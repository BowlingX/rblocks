import type React from 'react'
import { Suspense } from 'react'

import { LayoutSymbol } from './layout-symbol'

export default function PublicPageLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <>
      <Suspense fallback={null}>
        <LayoutSymbol slug="/layout/header" as="header" />
      </Suspense>
      {children}
      <Suspense fallback={null}>
        <LayoutSymbol slug="/layout/footer" as="footer" />
      </Suspense>
    </>
  )
}
