import type { IntlShape } from 'react-intl'

import type { AppAuthClient } from '#app/auth/client.jsx'
import type { ContentSource } from '#content/source.js'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import { PREVIEW_TOKEN_PATH, type PreviewContext } from '#preview'
import {
  answeredDestination,
  appendPreviewContext,
  postPreviewForm,
} from '#preview/client/submit-settings.js'
import { relativeHref } from '#utils/url'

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

const authorizationFailed = (intl: IntlShape) =>
  new Error(
    intl.formatMessage({
      defaultMessage: 'Could not authorize preview. Sign in again and retry.',
    }),
  )

function previewPath({ intl }: Options, site: string, href: string | null) {
  if (!href)
    throw new Error(
      intl.formatMessage({
        defaultMessage:
          'This item has no page at the selected date, variant, or publication state.',
      }),
    )
  const destination = new URL(href, site)
  if (destination.origin !== site)
    throw new Error(
      intl.formatMessage({
        defaultMessage: 'The page URL must belong to the preview site.',
      }),
    )
  return relativeHref(destination)
}

async function previewToken({ auth, intl }: Options, site: string) {
  const { data, error } = await auth.$fetch<{ token: string }>(
    PREVIEW_TOKEN_PATH,
    { method: 'POST', body: { site } },
  )
  if (error || !data) throw authorizationFailed(intl)
  return data.token
}

async function previewForm(
  options: Options,
  site: string,
  live: boolean,
  context?: PreviewContext,
) {
  const form = new FormData()
  form.set('action', live ? 'exit' : 'start')
  if (live) return form
  form.set('accessToken', await previewToken(options, site))
  appendPreviewContext(form, context)
  return form
}

/** Starts draft preview, or exits it for live, with a same-origin POST to the site; returns the page to open. */
export async function resolveSitePreviewUrl(
  options: Options,
  target: SitePreviewTarget,
  live: boolean,
  context?: PreviewContext,
) {
  const { intl } = options
  const site = new URL(options.previewUrl).origin
  if (site !== window.location.origin)
    throw new Error(
      intl.formatMessage({
        defaultMessage: 'Open the editor on the site’s address to preview it.',
      }),
    )
  const [next, form] = await Promise.all([
    previewTargetHref(
      options.source,
      target,
      live,
      context,
      options.resolveDocumentHref,
    ).then((href) => previewPath(options, site, href)),
    previewForm(options, site, live, context),
  ])
  form.set('next', next)
  const response = await postPreviewForm(options.previewUrl, form)
  const href = await answeredDestination(response, site)
  if (href) return href
  if (response.status === 401) throw authorizationFailed(intl)
  throw new Error(
    intl.formatMessage({
      defaultMessage: 'The site could not open the preview.',
    }),
  )
}
