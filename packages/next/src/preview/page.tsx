import { Suspense } from 'react'

import type { SchemaRegistry } from '@rblocks/core/cms'
import type { ResolvedDocumentMeta } from '@rblocks/core/cms/static'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'
import type { Metadata } from 'next'

import {
  fetchDocumentBySlug,
  fetchSymbolBySlug,
  resolveDocumentMeta,
} from '@rblocks/core/cms/static'
import { PreviewAccessError } from '@rblocks/core/preview'
import { PreviewDocument } from '@rblocks/core/preview/client'
import { fetchPreviewVariants } from '@rblocks/core/preview/server'
import { notFound } from 'next/navigation'

import type { App } from '../define.js'
import type {
  DocumentMetadataMapper,
  LayoutSymbolProps,
  PublishedPageProps,
  PublishedSegments,
} from '../pages/published-page.js'

import {
  CachedPageBody,
  CachedSymbol,
  cachedPageMeta,
} from '../pages/cached.js'
import { StaticDocumentBody } from '../pages/document-body.js'
import { slugPathOf } from '../routing.js'
import { resolvePreview } from './resolve.js'
import { getPreviewRuntime } from './runtime.js'

export function PreviewExpired({ app }: { app: App }) {
  return (
    <aside role="alert">
      <p>
        Preview access has expired or is no longer permitted. Open preview again
        from the editor.
      </p>
      <form action={app.paths.preview} method="post">
        <input type="hidden" name="action" value="exit" />
        <button type="submit">Exit preview</button>
      </form>
    </aside>
  )
}

async function PageBody({ app, segments }: PublishedPageProps) {
  const slug = slugPathOf(await segments)
  let runtime
  try {
    runtime = await getPreviewRuntime(app)
  } catch (error) {
    if (error instanceof PreviewAccessError) return <PreviewExpired app={app} />
    throw error
  }
  if (!runtime) return <CachedPageBody appId={app.id} slug={slug} />
  const fetched = await fetchDocumentBySlug(slug, {
    ...runtime.source,
    drafts: true,
    context: runtime.context,
  })
  if (!fetched) notFound()
  const document = {
    documentId: fetched.variant.documentId,
    variantId: fetched.variant.rowId,
    variantName: fetched.variant.displayName,
    variants: await fetchPreviewVariants(
      runtime.source,
      fetched.variant.documentId,
    ),
  }
  return (
    <>
      <PreviewDocument document={document} />
      <StaticDocumentBody
        appId={app.id}
        staticDoc={fetched.staticDoc}
        scope={`preview page "${slug}"`}
        // oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop -- This server action captures only the app ID.
        resolve={resolvePreview.bind(null, app.id)}
      />
    </>
  )
}

/** Published caches for visitors; authorized drafts throughout the request in preview. */
export function Page(props: PublishedPageProps) {
  return (
    <Suspense fallback={null}>
      <PageBody {...props} />
    </Suspense>
  )
}

export async function pageMetadata<
  S extends SchemaRegistry,
  D extends DocumentTypeRegistry,
>(
  app: App<S, D>,
  map: DocumentMetadataMapper<D>,
  segments?: PublishedSegments,
): Promise<Metadata> {
  const slug = slugPathOf(await segments)
  let runtime
  try {
    runtime = await getPreviewRuntime(app)
  } catch (error) {
    if (error instanceof PreviewAccessError)
      return {
        title: 'Preview expired',
        robots: { index: false, follow: false },
      }
    throw error
  }
  if (!runtime) {
    const resolved = await cachedPageMeta(app.id, slug)
    return resolved
      ? map(resolved.meta as ResolvedDocumentMeta<D> | undefined, slug)
      : {}
  }
  const fetched = await fetchDocumentBySlug(slug, {
    ...runtime.source,
    drafts: true,
    context: runtime.context,
  })
  const meta = fetched
    ? await resolveDocumentMeta(
        app.documentTypeRegistry,
        fetched.metadata,
        `preview page "${slug}"`,
        runtime.props,
      )
    : undefined
  return {
    ...map(meta as ResolvedDocumentMeta<D> | undefined, slug),
    robots: { index: false, follow: false },
  }
}

export async function PreviewSymbol({
  app,
  slug,
  as: Region = 'div',
}: LayoutSymbolProps) {
  let runtime
  try {
    runtime = await getPreviewRuntime(app)
  } catch (error) {
    if (error instanceof PreviewAccessError) return null
    throw error
  }
  if (!runtime) return <CachedSymbol appId={app.id} slug={slug} as={Region} />
  const fetched = await fetchSymbolBySlug(slug, {
    ...runtime.source,
    drafts: true,
    context: runtime.context,
  })
  return fetched ? (
    <Region>
      <StaticDocumentBody
        appId={app.id}
        staticDoc={fetched.staticDoc}
        scope={`preview symbol "${slug}"`}
        // oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop -- This server action captures only the app ID.
        resolve={resolvePreview.bind(null, app.id)}
      />
    </Region>
  ) : null
}
