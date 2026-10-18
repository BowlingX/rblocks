import {
  PreviewAccessError,
  previewContextSchema,
  type PreviewAuthorizer,
  type PreviewSession,
} from '../index.js'
import { settingsSession } from './settings-session.js'

export const PREVIEW_HEADERS = {
  'cache-control': 'private, no-store',
  'referrer-policy': 'no-referrer',
  'x-robots-tag': 'noindex, nofollow',
}

/** Resolves only local page URLs, rejecting redirects into APIs or framework routes. */
export function previewDestination(
  value: string,
  siteUrl: string,
  excluded: readonly string[] = [],
) {
  if (
    !value.startsWith('/') ||
    value.startsWith('//') ||
    // oxlint-disable-next-line no-control-regex -- Reject URL control characters before normalization.
    /[\\\u0000-\u0020\u007F]/u.test(value)
  )
    return null
  const url = new URL(value, siteUrl)
  if (url.origin !== new URL(siteUrl).origin) return null
  let path: string
  try {
    path = decodeURIComponent(url.pathname)
  } catch {
    return null
  }
  // oxlint-disable-next-line no-control-regex -- Encoded controls and backslashes are also unsafe.
  if (path.startsWith('//') || /[\\\u0000-\u001F\u007F]/u.test(path))
    return null
  if (
    ['/api', '/_next', ...excluded].some(
      (prefix) => path === prefix || path.startsWith(`${prefix}/`),
    )
  )
    return null
  return `${url.pathname}${url.search}${url.hash}`
}

export interface PreviewHandlerOptions {
  siteUrl: string
  excludedPaths?: readonly string[]
  authorize: PreviewAuthorizer
  read: () => Promise<PreviewSession | null>
  write: (session: PreviewSession) => Promise<void>
  enable: () => Promise<void>
  disable: () => Promise<void>
  /** Fetch only variants belonging to this document, using the authorized session. */
  variants?: (
    session: PreviewSession,
    documentId: string,
  ) => Promise<readonly { id: string }[]>
}

function redirect(next: string, siteUrl: string) {
  return new Response(null, {
    status: 303,
    headers: {
      ...PREVIEW_HEADERS,
      location: new URL(next, siteUrl).href,
    },
  })
}

async function startPreview(request: Request, options: PreviewHandlerOptions) {
  const params = new URL(request.url).searchParams
  const next = previewDestination(
    params.get('next') ?? '/',
    options.siteUrl,
    options.excludedPaths,
  )
  const token = params.get('accessToken')
  if (!next) return response('Invalid preview destination.', 400)
  if (!token) return response('A preview token is required.', 401)
  const parsed = previewContextSchema.safeParse({
    at: params.get('at'),
    variants: params.getAll('variant'),
  })
  if (!parsed.success) return response('Invalid preview settings.', 400)
  const identity = await options.authorize(token)
  if (params.get('source') === 'live') {
    await options.disable()
  } else {
    await options.write({ accessToken: token, identity, context: parsed.data })
    await options.enable()
  }
  return redirect(next, options.siteUrl)
}

async function updateSettings(
  form: FormData,
  next: string,
  options: PreviewHandlerOptions,
  json: boolean,
) {
  const parsed = settingsSchema.safeParse({
    ...Object.fromEntries(form),
    mode: form.get('previewMode') ?? undefined,
  })
  if (!parsed.success) return response('Invalid preview settings.', 400)
  const session = await settingsSession(form, options)
  const context = await settingsContext(parsed.data, session, options)
  if (!context) return response('Invalid preview settings.', 400)
  await options.write({ ...session, context })
  if (form.has('accessToken')) await options.enable()
  return json
    ? Response.json({ next }, { headers: PREVIEW_HEADERS })
    : redirect(next, options.siteUrl)
}

const settingsSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('variant'),
    documentId: z.uuid(),
    variant: z.uuid(),
  }),
  z.object({
    mode: z.enum(['automatic', 'date']).optional(),
    at: z.union([z.iso.datetime({ offset: true }), z.literal('')]).optional(),
  }),
])

async function settingsContext(
  settings: z.infer<typeof settingsSchema>,
  session: PreviewSession,
  options: PreviewHandlerOptions,
) {
  if (settings.mode !== 'variant')
    return {
      at: settings.mode === 'automatic' ? null : settings.at || null,
      variants: [],
    }
  if (!options.variants) return null
  const variants = await options.variants(session, settings.documentId)
  const ids = new Set(variants.map(({ id }) => id))
  if (!ids.has(settings.variant)) return null
  const parsed = previewContextSchema.safeParse({
    at: null,
    variants: [
      ...session.context.variants.filter((id) => !ids.has(id)),
      settings.variant,
    ],
  })
  return parsed.success ? parsed.data : null
}

async function mutatePreview(request: Request, options: PreviewHandlerOptions) {
  // Cross-origin editor launches use GET; mutations only come from this site.
  if (request.headers.get('origin') !== new URL(options.siteUrl).origin)
    return response('Invalid request origin.', 403)
  const form = await request.formData()
  const next = previewDestination(
    String(form.get('next') ?? '/'),
    options.siteUrl,
    options.excludedPaths,
  )
  if (!next) return response('Invalid preview destination.', 400)
  switch (form.get('action')) {
    case 'exit':
      await options.disable()
      return redirect(next, options.siteUrl)
    case 'settings':
      return updateSettings(
        form,
        next,
        options,
        request.headers.get('accept')?.includes('application/json') ?? false,
      )
    default:
      return response('Unknown preview action.', 400)
  }
}

/** Framework adapters own cookie/Draft Mode changes; authorization and HTTP semantics are shared. */
export function createPreviewHandler(options: PreviewHandlerOptions) {
  return async (request: Request) => {
    try {
      switch (request.method) {
        case 'GET':
          return await startPreview(request, options)
        case 'POST':
          return await mutatePreview(request, options)
        default:
          return new Response(null, {
            status: 405,
            headers: { ...PREVIEW_HEADERS, allow: 'GET, POST' },
          })
      }
    } catch (error) {
      if (error instanceof PreviewAccessError)
        return response(error.message, 401)
      if (error instanceof TypeError)
        return response('Invalid preview request.', 400)
      throw error
    }
  }
}

const response = (message: string, status: number) =>
  new Response(message, { status, headers: PREVIEW_HEADERS })
import * as z from 'zod'
