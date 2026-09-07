import { PublishedPage, publishedPageMetadata } from '@rblocks/next'

import { documentMetaToMetadata } from '@/lib/cms/metadata'
import { app } from '@/rblocks'

interface Props {
  params: Promise<{ slug: string[] }>
}

export function generateStaticParams() {
  return [{ slug: ['__placeholder'] }]
}

export function generateMetadata({ params }: Props) {
  return publishedPageMetadata(
    app,
    documentMetaToMetadata,
    params.then(({ slug }) => slug),
  )
}

export default function PublicPage({ params }: Props) {
  return <PublishedPage app={app} segments={params.then(({ slug }) => slug)} />
}
