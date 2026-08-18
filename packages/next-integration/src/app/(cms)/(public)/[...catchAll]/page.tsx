import { Suspense } from 'react'

import { slugPathFromSegments } from '@/lib/cms/routing'

import { PublishedPageBody, publishedPageMetadata } from '../published-page'

export function generateStaticParams() {
  return [{ catchAll: ['__placeholder'] }]
}

export default function PublicPage({ params }: PageProps<'/[...catchAll]'>) {
  return (
    <Suspense fallback={null}>
      <CatchAllBody params={params} />
    </Suspense>
  )
}

export async function generateMetadata({
  params,
}: PageProps<'/[...catchAll]'>) {
  const { catchAll } = await params
  return publishedPageMetadata(slugPathFromSegments(catchAll))
}

async function CatchAllBody({
  params,
}: {
  params: PageProps<'/[...catchAll]'>['params']
}) {
  const { catchAll } = await params
  return <PublishedPageBody slug={slugPathFromSegments(catchAll)} />
}
