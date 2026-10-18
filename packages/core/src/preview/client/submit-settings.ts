import { PREVIEW_TOKEN_PATH } from '../index.js'

export class PreviewSettingsError extends Error {
  constructor(readonly reason: 'applyFailed' | 'renewalFailed') {
    super(reason)
  }
}

async function freshToken(
  authUrl: string,
  site: string,
  fetcher: typeof fetch,
) {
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
  if (!response.ok) throw new PreviewSettingsError('renewalFailed')
  const data = (await response.json()) as { token?: unknown }
  if (typeof data.token !== 'string' || !data.token)
    throw new PreviewSettingsError('renewalFailed')
  return data.token
}

/** Retry once using the browser's editor login; an expired preview token cannot renew itself. */
export async function submitPreviewSettings(
  {
    action,
    authUrl,
    site,
    data,
  }: { action: string; authUrl?: string; site: string; data: FormData },
  fetcher = fetch,
) {
  const submit = () =>
    fetcher(action, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      headers: { accept: 'application/json' },
      body: data,
      signal: AbortSignal.timeout(15_000),
    })
  let response = await submit()
  if (response.status === 401 && authUrl) {
    data.set('accessToken', await freshToken(authUrl, site, fetcher))
    response = await submit()
  }
  if (response.status === 401) throw new PreviewSettingsError('renewalFailed')
  if (!response.ok) throw new PreviewSettingsError('applyFailed')
  const result = (await response.json()) as { next?: unknown }
  if (typeof result.next !== 'string')
    throw new PreviewSettingsError('applyFailed')
  const next = new URL(result.next, site)
  if (next.origin !== site) throw new PreviewSettingsError('applyFailed')
  return next.href
}
