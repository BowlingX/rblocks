import { Suspense } from 'react'

import { LayoutSymbol, PreviewToolbar } from '@rblocks/next'

import { app } from '@/rblocks'

export default function PublicPageLayout({ children }: LayoutProps<'/'>) {
  return (
    <PreviewToolbar app={app} position="bottom-right">
      <Suspense fallback={null}>
        <LayoutSymbol app={app} slug="/layout/header" as="header" />
      </Suspense>
      <main className="min-h-svh">{children}</main>
      <Suspense fallback={null}>
        <LayoutSymbol app={app} slug="/layout/footer" as="footer" />
      </Suspense>
    </PreviewToolbar>
  )
}
