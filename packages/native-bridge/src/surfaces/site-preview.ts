'use client'

import { useMemo } from 'react'

import type { ContentSource } from '@rblocks/core/content'
import type { CollectionRegistry } from '@rblocks/core/schema'
import type { DocumentHrefResolver } from '@rblocks/core/tiptap/renderers'
import type { IntlShape } from 'react-intl'

import { useEditorContentSource } from '@rblocks/core/app/apollo'
import {
  type AppAuthClient,
  useOptionalAuthClient,
} from '@rblocks/core/internal/app/auth/client.jsx'
import {
  exitSitePreview,
  livePreviewHref,
  resolveSitePreviewUrl,
} from '@rblocks/core/internal/app/routes/preview/resolve-site-preview-url.js'
import { useOptionalWorkspaceConfig } from '@rblocks/core/internal/app/workspace-config.jsx'
import { ownValue } from '@rblocks/core/internal/utils/own-value.js'
import { useIntl } from 'react-intl'

import type { PreviewTarget } from '#protocol'

import { BridgeError } from '#transport'

/** Opens pages of the site for `site.preview` and `site.endPreview`. */
export interface SitePreview {
  /** The page of `target`; draft starts draft preview in this page's session, live leaves it alone. */
  open(target: PreviewTarget, live: boolean): Promise<string>
  end(): Promise<void>
}

interface SitePreviewOptions {
  previewUrl: string
  source: ContentSource
  auth: Pick<AppAuthClient, '$fetch'>
  intl: IntlShape
  resolveDocumentHref?: DocumentHrefResolver | undefined
  collections: CollectionRegistry | undefined
}

function siteTarget(
  target: PreviewTarget,
  collections: CollectionRegistry | undefined,
) {
  if (target.kind === 'document') return { documentId: target.documentId }
  const collection = collections && ownValue(collections, target.collection)
  if (!collection) {
    throw new BridgeError({
      code: 'not_found',
      message: `No collection ${target.collection}`,
    })
  }
  return { collection, itemId: target.itemId }
}

async function refusedAs<T>(open: () => Promise<T>) {
  try {
    return await open()
  } catch (error) {
    if (error instanceof BridgeError || !(error instanceof Error)) throw error
    throw new BridgeError({ code: 'rejected', message: error.message })
  }
}

/** The web editor's preview flow for a page signed in with the app's session; the site's refusals answer `rejected`. */
export function createSitePreview({
  collections,
  ...options
}: SitePreviewOptions): SitePreview {
  return {
    open: (target, live) =>
      refusedAs(() => {
        const page = siteTarget(target, collections)
        return live
          ? livePreviewHref(options, page)
          : resolveSitePreviewUrl(options, page, false)
      }),
    end: () => refusedAs(async () => void (await exitSitePreview(options))),
  }
}

/** The site's preview for this page; undefined without a preview URL or a sign-in. */
export function useSitePreview(): SitePreview | undefined {
  const config = useOptionalWorkspaceConfig()
  const auth = useOptionalAuthClient()
  const source = useEditorContentSource()
  const intl = useIntl()
  return useMemo(
    () =>
      config?.previewUrl && auth
        ? createSitePreview({
            previewUrl: config.previewUrl,
            source,
            auth,
            intl,
            resolveDocumentHref: config.resolveDocumentHref,
            collections: config.collections,
          })
        : undefined,
    [config, auth, source, intl],
  )
}
