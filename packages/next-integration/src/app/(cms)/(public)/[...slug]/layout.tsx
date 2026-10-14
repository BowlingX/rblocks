import { Suspense } from 'react'

import { Breadcrumb } from '@/lib/cms/components/breadcrumb/Breadcrumb'

export default function PageLayout({
  children,
  params,
}: LayoutProps<'/[...slug]'>) {
  return (
    <>
      <Suspense fallback={null}>
        <Breadcrumb segments={params.then(({ slug }) => slug)} />
      </Suspense>
      {children}
    </>
  )
}
