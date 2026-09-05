import { PublishedPage, publishedPageMetadata } from '@rblocks/next'

import { documentMetaToMetadata } from '@/lib/cms/metadata'
import { app } from '@/rblocks'

export function generateMetadata() {
  return publishedPageMetadata(app, undefined, documentMetaToMetadata)
}

export default function HomePage() {
  return <PublishedPage app={app} />
}
