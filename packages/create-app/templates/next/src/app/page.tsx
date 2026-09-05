import { PublishedPage, publishedPageMetadata } from '@rblocks/next'

import { app } from '@/rblocks'

export function generateMetadata() {
  return publishedPageMetadata(app)
}

export default function HomePage() {
  return <PublishedPage app={app} />
}
