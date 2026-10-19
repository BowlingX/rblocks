import { Page, pageMetadata } from '@rblocks/next'

import { documentMetaToMetadata } from '@/lib/cms/metadata'
import { app } from '@/rblocks'

export function generateMetadata() {
  return pageMetadata(app, documentMetaToMetadata)
}

export default function HomePage() {
  return <Page app={app} />
}
