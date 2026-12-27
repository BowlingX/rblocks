import type { MetadataRoute } from 'next'

import { changelog } from '@/lib/changelog-source'
import { siteUrl } from '@/lib/site'
import { source } from '@/lib/source'

export const dynamic = 'force-static'

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = new Set([
    '',
    '/demo',
    '/license',
    ...source.getPages().map((page) => page.url),
    ...changelog.map((page) => page.canonical),
  ])
  return [...paths].map((path) => ({ url: `${siteUrl}${path}/` }))
}
