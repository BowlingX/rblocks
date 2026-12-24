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

interface SiteOptions {
  previewUrl: string
  intl: IntlShape
}

interface TargetOptions extends SiteOptions {
  source: ContentSource
  resolveDocumentHref?: DocumentHrefResolver
}

interface StartOptions extends TargetOptions {
  /** Mints the token the site's preview route trades for a draft session on `site`. */
  previewToken: (site: string) => Promise<string>
}

interface Options extends TargetOptions {
  auth: Pick<AppAuthClient, '$fetch'>
}

/** The target has no page as asked for, such as a live one before its first publish. */
export class NoPreviewPageError extends Error {}

const authorizationFailed = (intl: IntlShape) =>
  new Error(
    intl.formatMessage({
      defaultMessage: 'Could not authorize preview. Sign in again and retry.',
    }),
  )

/** The preview site's origin; it has to be the page's own, as the preview route sets its cookies there. */
function previewSite({ previewUrl, intl }: SiteOptions) {
  const site = new URL(previewUrl).origin
  if (site !== window.location.origin)
    throw new Error(
      intl.formatMessage({
        defaultMessage: 'Open the editor on the site’s address to preview it.',
      }),
    )
  return site
}

async function targetPath(
  options: TargetOptions,
  site: string,
  target: SitePreviewTarget,
  live: boolean,
  context: PreviewContext | undefined,
) {
  const { intl } = options
  const href = await previewTargetHref(
    options.source,
    target,
    live,
    context,
    options.resolveDocumentHref,
  )
  if (!href)
    throw new NoPreviewPageError(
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

async function postPreview(
  { previewUrl, intl }: SiteOptions,
  site: string,
  form: FormData,
) {
  const response = await postPreviewForm(previewUrl, form)
  const href = await answeredDestination(response, site)
  if (href) return href
  if (response.status === 401) throw authorizationFailed(intl)
  throw new Error(
    intl.formatMessage({
      defaultMessage: 'The site could not open the preview.',
    }),
  )
}

/** The published page of `target` on the preview site, as people without a draft session see it. */
export async function livePreviewHref(
  options: TargetOptions,
  target: SitePreviewTarget,
  context?: PreviewContext,
) {
  const site = previewSite(options)
  return new URL(await targetPath(options, site, target, true, context), site)
    .href
}

/** Starts draft preview with a POST from the site's own origin carrying a fresh token; returns the page to open. */
export async function startSitePreview(
  options: StartOptions,
  target: SitePreviewTarget,
  context?: PreviewContext,
) {
  const site = previewSite(options)
  const [next, token] = await Promise.all([
    targetPath(options, site, target, false, context),
    options.previewToken(site),
  ])
  const form = new FormData()
  form.set('action', 'start')
  form.set('accessToken', token)
  appendPreviewContext(form, context)
  form.set('next', next)
  return postPreview(options, site, form)
}

/** Ends draft preview on the site, then answers `next` there: a path on the site, its home page by default. */
export function exitSitePreview(options: SiteOptions, next = '/') {
  const site = previewSite(options)
  const form = new FormData()
  form.set('action', 'exit')
  form.set('next', next)
  return postPreview(options, site, form)
}

async function authPreviewToken(
  { auth, intl }: Pick<Options, 'auth' | 'intl'>,
  site: string,
) {
  const { data, error } = await auth.$fetch<{ token: string }>(
    PREVIEW_TOKEN_PATH,
    { method: 'POST', body: { site } },
  )
  if (error || !data) throw authorizationFailed(intl)
  return data.token
}

/** Starts draft preview, or exits it for live, with a same-origin POST to the site; returns the page to open. */
export async function resolveSitePreviewUrl(
  options: Options,
  target: SitePreviewTarget,
  live: boolean,
  context?: PreviewContext,
) {
  if (!live) {
    return startSitePreview(
      { ...options, previewToken: (site) => authPreviewToken(options, site) },
      target,
      context,
    )
  }
  const site = previewSite(options)
  return exitSitePreview(
    options,
    await targetPath(options, site, target, true, context),
  )
}
