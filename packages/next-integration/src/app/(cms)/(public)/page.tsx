import { Suspense } from 'react'

import { HOME_SLUG_PATH } from '@/lib/cms/routing'

import { PublishedPageBody, publishedPageMetadata } from './published-page'

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <PublishedPageBody slug={HOME_SLUG_PATH} />
    </Suspense>
  )
}

export function generateMetadata() {
  return publishedPageMetadata(HOME_SLUG_PATH)
}
