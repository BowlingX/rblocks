import { Suspense } from 'react'

import type { SchemaRegistry } from '@rblocks/core/cms'
import type { ResolvedDocumentMeta } from '@rblocks/core/cms/static'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'
import type { Metadata } from 'next'

import type { App } from '../define.js'
import type { DocumentMetadataMapper } from './metadata.js'

import { slugPathOf } from '../routing.js'
import { CachedPageBody, CachedSymbol, cachedPageMeta } from './cached.js'
import { defaultDocumentMetadata } from './metadata.js'

export type PublishedSegments =
  | readonly string[]
  | undefined
  | Promise<readonly string[] | undefined>

export interface PublishedPageProps {
  app: App
  segments?: PublishedSegments
}

async function PublishedPageBody({ app, segments }: PublishedPageProps) {
  return (
    <CachedPageBody
      appId={app.id}
      slug={slugPathOf(app.homeSlug, await segments)}
    />
  )
}

export function PublishedPage(props: PublishedPageProps) {
  return (
    <Suspense fallback={null}>
      <PublishedPageBody {...props} />
    </Suspense>
  )
}

export async function publishedPageMetadata<
  TSchemas extends SchemaRegistry,
  TDocs extends DocumentTypeRegistry,
>(
  app: App<TSchemas, TDocs>,
  segments?: PublishedSegments,
  map: DocumentMetadataMapper<TDocs> = defaultDocumentMetadata,
): Promise<Metadata> {
  const slug = slugPathOf(app.homeSlug, await segments)
  const resolved = await cachedPageMeta(app.id, slug)
  if (!resolved) return {}
  return map(resolved.meta as ResolvedDocumentMeta<TDocs> | undefined, {
    slug,
    fallbackTitle: resolved.fallbackTitle,
  })
}

export interface LayoutSymbolProps {
  app: App
  slug: string
  as?: keyof React.JSX.IntrinsicElements
}

export function LayoutSymbol({ app, slug, as = 'div' }: LayoutSymbolProps) {
  return <CachedSymbol appId={app.id} slug={slug} as={as} />
}
