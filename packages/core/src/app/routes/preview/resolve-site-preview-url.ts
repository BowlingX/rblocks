import type { IntlShape } from 'react-intl'

import type { AppAuthClient } from '#app/auth/client.jsx'
import type { ContentSource } from '#content/source.js'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import { PREVIEW_TOKEN_PATH, type PreviewContext } from '#preview'

import {
  previewTargetHref,
  type SitePreviewTarget,
} from './preview-target-href.js'

interface Options {
  previewUrl: string
  source: ContentSource
  auth: Pick<AppAuthClient, '$fetch'>
  intl: IntlShape
  resolveDocumentHref?: DocumentHrefResolver
}

function previewEntry(
  options: Options,
  href: string | null,
  live: boolean,
  context?: PreviewContext,
) {
  const { intl } = options
  if (!href)
    throw new Error(
      intl.formatMessage({
        defaultMessage:
          'This item has no page at the selected date, variant, or publication state.',
      }),
    )
  const entry = new URL(options.previewUrl)
  const destination = new URL(href, entry.origin)
  if (destination.origin !== entry.origin)
    throw new Error(
      intl.formatMessage({
        defaultMessage: 'The page URL must belong to the preview site.',
      }),
    )
  entry.searchParams.set(
    'next',
    `${destination.pathname}${destination.search}${destination.hash}`,
  )
  if (live) {
    entry.searchParams.set('source', 'live')
  } else {
    if (context?.at) entry.searchParams.set('at', context.at)
    for (const variant of context?.variants ?? [])
      entry.searchParams.append('variant', variant)
  }
  return entry
}

/** Resolve and validate the destination before requesting a credential for its site. */
export async function resolveSitePreviewUrl(
  options: Options,
  target: SitePreviewTarget,
  live: boolean,
  context?: PreviewContext,
) {
  const href = await previewTargetHref(
    options.source,
    target,
    live,
    context,
    options.resolveDocumentHref,
  )
  const entry = previewEntry(options, href, live, context)
  const { data, error } = await options.auth.$fetch<{ token: string }>(
    PREVIEW_TOKEN_PATH,
    { method: 'POST', body: { site: entry.origin } },
  )
  if (error || !data)
    throw new Error(
      options.intl.formatMessage({
        defaultMessage: 'Could not authorize preview. Sign in again and retry.',
      }),
    )
  entry.searchParams.set('accessToken', data.token)
  return entry.href
}
