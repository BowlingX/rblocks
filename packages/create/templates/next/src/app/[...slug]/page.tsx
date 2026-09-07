import { PublishedPage, publishedPageMetadata } from '@rblocks/next'

import { documentMetaToMetadata } from '@/lib/cms/metadata'
import { app } from '@/rblocks'

export function generateStaticParams() {
  return [{ slug: ['__placeholder'] }]
}

export function generateMetadata({ params }: PageProps<'/[...slug]'>) {
  return publishedPageMetadata(
    app,
    documentMetaToMetadata,
    params.then(({ slug }) => slug),
  )
}

export default function PublicPage({ params }: PageProps<'/[...slug]'>) {
  return <PublishedPage app={app} segments={params.then(({ slug }) => slug)} />
}
