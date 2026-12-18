import { PREVIEW_TOKEN_PATH, type PreviewContext } from '#preview'

/** The editor login or the site refused preview access, so preview ends. Every other failure is a plain `Error`. */
export class PreviewRefusedError extends Error {
  constructor() {
    super('Preview access was refused.')
    this.name = 'PreviewRefusedError'
  }
}

function accepted(response: Response, refused: readonly number[]) {
  if (refused.includes(response.status)) throw new PreviewRefusedError()
  if (!response.ok)
    throw new Error(`Preview request failed with status ${response.status}.`)
  return response
}

async function mintToken(authUrl: string, site: string, fetcher: typeof fetch) {
  const response = await fetcher(
    `${authUrl.replace(/\/+$/u, '')}${PREVIEW_TOKEN_PATH}`,
    {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ site }),
      signal: AbortSignal.timeout(15_000),
    },
  )
  const data = (await accepted(response, [401, 403]).json()) as {
    token?: unknown
  }
  if (typeof data.token !== 'string' || !data.token)
    throw new Error('The editor login answered no preview token.')
  return data.token
}

/** Adds the date and variant pins of `context` the way the site's preview route reads them. */
export function appendPreviewContext(
  form: FormData,
  context: PreviewContext | undefined,
) {
  if (context?.at) form.set('at', context.at)
  for (const variant of context?.variants ?? []) form.append('variant', variant)
}

/** Sends a preview action to the site's preview route, asking for a JSON answer. */
export function postPreviewForm(
  action: string,
  data: FormData,
  fetcher = fetch,
) {
  return fetcher(action, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    headers: { accept: 'application/json' },
    body: data,
    signal: AbortSignal.timeout(15_000),
  })
}

/** The absolute page a successful preview action answers with; null when it failed or points off the site. */
export async function answeredDestination(response: Response, site: string) {
  if (!response.ok) return null
  const result = (await response.json()) as { next?: unknown }
  if (typeof result.next !== 'string') return null
  const next = new URL(result.next, site)
  return next.origin === site ? next.href : null
}

interface RenewTarget {
  action: string
  /** Browser-facing Better Auth base URL. */
  authUrl: string
  site: string
  /** Applies when the site no longer has a session for this editor. */
  context: PreviewContext | undefined
}

/** Extends the session with a token minted through the browser's editor login; resolves to the seconds until the new expiry, measured on the site. */
export async function renewPreview(
  { action, authUrl, site, context }: RenewTarget,
  fetcher = fetch,
) {
  const data = new FormData()
  data.set('action', 'renew')
  data.set('accessToken', await mintToken(authUrl, site, fetcher))
  appendPreviewContext(data, context)
  const response = accepted(await postPreviewForm(action, data, fetcher), [401])
  const { expiresIn } = (await response.json()) as { expiresIn?: unknown }
  if (typeof expiresIn !== 'number')
    throw new TypeError('The preview route answered no expiry.')
  return expiresIn
}

/** An ended session is renewed through the editor login before the same settings are sent again. */
export async function submitPreviewSettings(
  { data, ...target }: RenewTarget & { data: FormData },
  fetcher = fetch,
) {
  let response = await postPreviewForm(target.action, data, fetcher)
  if (response.status === 401) {
    await renewPreview(target, fetcher)
    response = await postPreviewForm(target.action, data, fetcher)
  }
  const next = await answeredDestination(accepted(response, [401]), target.site)
  if (!next) throw new Error('The preview route answered no page on the site.')
  return next
}
