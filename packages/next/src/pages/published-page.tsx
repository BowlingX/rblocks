import { Suspense } from 'react'

import type { SchemaRegistry } from '@rblocks/core/cms'
import type { ResolvedDocumentMeta } from '@rblocks/core/cms/static'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'
import type { Metadata } from 'next'

import type { App } from '../define.js'

import { PreviewSymbol } from '../preview/page.js'
import { slugPathOf } from '../routing.js'
import { CachedPageBody, CachedSymbol, cachedPageMeta } from './cached.js'

export type DocumentMetadataMapper<TDocs extends DocumentTypeRegistry> = (
  meta: ResolvedDocumentMeta<TDocs> | undefined,
  slug: string,
) => Metadata

export type PublishedSegments =
  | readonly string[]
  | undefined
  | Promise<readonly string[] | undefined>

export interface PublishedPageProps {
  app: App
  segments?: PublishedSegments
}

async function PublishedPageBody({ app, segments }: PublishedPageProps) {
  return <CachedPageBody appId={app.id} slug={slugPathOf(await segments)} />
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
  map: DocumentMetadataMapper<TDocs>,
  segments?: PublishedSegments,
): Promise<Metadata> {
  const slug = slugPathOf(await segments)
  const resolved = await cachedPageMeta(app.id, slug)
  if (!resolved) return {}
  return map(resolved.meta as ResolvedDocumentMeta<TDocs> | undefined, slug)
}

export interface LayoutSymbolProps {
  app: App
  slug: string
  as?: keyof React.JSX.IntrinsicElements
}

export function LayoutSymbol({ app, slug, as = 'div' }: LayoutSymbolProps) {
  if (app.preview)
    return (
      <Suspense fallback={null}>
        <PreviewSymbol app={app} slug={slug} as={as} />
      </Suspense>
    )
  return <CachedSymbol appId={app.id} slug={slug} as={as} />
}
