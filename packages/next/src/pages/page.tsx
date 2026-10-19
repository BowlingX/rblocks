import { Suspense } from 'react'

import type { SchemaRegistry } from '@rblocks/core/cms'
import type {
  FetchedDocumentVariant,
  ResolvedDocumentMeta,
} from '@rblocks/core/cms/static'
import type { ContentSource } from '@rblocks/core/content'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'
import type { Metadata } from 'next'

import { resolveDocumentMeta } from '@rblocks/core/cms/static'
import { PreviewDocument } from '@rblocks/core/preview/client'
import { fetchPreviewVariants } from '@rblocks/core/preview/server'
import { notFound } from 'next/navigation'

import type { App } from '#define.js'

import { CachedPageBody, CachedSymbol, cachedPageMeta } from '#pages/cached.jsx'
import { StaticDocumentBody } from '#pages/document-body.jsx'
import { previewMetadata } from '#preview/metadata.js'
import { getPreviewRuntime } from '#preview/runtime.js'
import { slugPathOf } from '#routing.js'

export type DocumentMetadataMapper<TDocs extends DocumentTypeRegistry> = (
  meta: ResolvedDocumentMeta<TDocs> | undefined,
  slug: string,
) => Metadata

export type PageSegments =
  | readonly string[]
  | undefined
  | Promise<readonly string[] | undefined>

export interface DocumentPageProps {
  app: App
  segments?: PageSegments
}

export interface LayoutSymbolProps {
  app: App
  slug: string
  as?: keyof React.JSX.IntrinsicElements
}

async function previewDocumentInfo(
  source: ContentSource,
  variant: FetchedDocumentVariant,
) {
  return {
    documentId: variant.documentId,
    variantId: variant.rowId,
    variantName: variant.displayName,
    variants: await fetchPreviewVariants(source, variant.documentId),
  }
}

async function RegisteredDocument({
  source,
  variant,
}: {
  source: ContentSource
  variant: FetchedDocumentVariant
}) {
  return (
    <PreviewDocument document={await previewDocumentInfo(source, variant)} />
  )
}

async function PageBody({ app, segments }: DocumentPageProps) {
  const slug = slugPathOf(await segments)
  const runtime = await getPreviewRuntime(app)
  if (!runtime) return <CachedPageBody appId={app.id} slug={slug} />
  const fetched = await runtime.page(slug)
  if (!fetched) notFound()
  return (
    <>
      <Suspense fallback={null}>
        <RegisteredDocument source={runtime.source} variant={fetched.variant} />
      </Suspense>
      <StaticDocumentBody
        appId={app.id}
        staticDoc={fetched.staticDoc}
        scope={`preview page "${slug}"`}
        drafts
      />
    </>
  )
}

/** Published caches for visitors; with `preview` enabled, drafts throughout the request in Draft Mode. */
export function Page(props: DocumentPageProps) {
  return (
    <Suspense fallback={null}>
      <PageBody {...props} />
    </Suspense>
  )
}

type PreviewRuntime = NonNullable<Awaited<ReturnType<typeof getPreviewRuntime>>>

async function previewPageMeta(
  runtime: PreviewRuntime,
  app: App,
  slug: string,
) {
  const fetched = await runtime.page(slug)
  return fetched
    ? {
        meta: await resolveDocumentMeta(
          app.documentTypeRegistry,
          fetched.metadata,
          `preview page "${slug}"`,
          runtime.props,
        ),
      }
    : null
}

export function pageMetadata<
  S extends SchemaRegistry,
  D extends DocumentTypeRegistry,
>(app: App<S, D>, map: DocumentMetadataMapper<D>, segments?: PageSegments) {
  return previewMetadata(app, async () => {
    const slug = slugPathOf(await segments)
    const runtime = await getPreviewRuntime(app)
    const resolved = runtime
      ? await previewPageMeta(runtime, app, slug)
      : await cachedPageMeta(app.id, slug)
    return resolved
      ? map(resolved.meta as ResolvedDocumentMeta<D> | undefined, slug)
      : {}
  })
}

async function SymbolBody({
  app,
  slug,
  as: Region = 'div',
}: LayoutSymbolProps) {
  const runtime = await getPreviewRuntime(app)
  if (!runtime) return <CachedSymbol appId={app.id} slug={slug} as={Region} />
  const fetched = await runtime.symbol(slug)
  return fetched ? (
    <Region>
      <StaticDocumentBody
        appId={app.id}
        staticDoc={fetched.staticDoc}
        scope={`preview symbol "${slug}"`}
        drafts
      />
    </Region>
  ) : null
}

export function LayoutSymbol({ app, slug, as = 'div' }: LayoutSymbolProps) {
  if (!app.preview) return <CachedSymbol appId={app.id} slug={slug} as={as} />
  return (
    <Suspense fallback={null}>
      <SymbolBody app={app} slug={slug} as={as} />
    </Suspense>
  )
}
